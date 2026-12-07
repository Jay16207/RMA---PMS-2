import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { writeAuditLog } from '../../utils/audit';

export const MESSAGE_USER_SELECT = {
  id: true,
  userCode: true,
  fullName: true,
  initials: true,
  role: true,
} as const;

export const MESSAGE_INCLUDE = {
  sender: { select: MESSAGE_USER_SELECT },
  recipient: { select: MESSAGE_USER_SELECT },
  replies: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      sender: { select: MESSAGE_USER_SELECT },
    },
  },
} as const;

export async function listUserMessages(params: {
  userId: string;
  filter: 'all' | 'unread';
  search?: string;
}) {
  const andConditions: Prisma.MessageWhereInput[] = [];

  if (params.filter === 'unread') {
    andConditions.push({
      recipientId: params.userId,
      isRead: false,
    });
  } else {
    andConditions.push({
      OR: [{ recipientId: params.userId }, { senderId: params.userId }],
    });
  }

  if (params.search) {
    andConditions.push({
      OR: [
        { subject: { contains: params.search, mode: 'insensitive' } },
        { body: { contains: params.search, mode: 'insensitive' } },
        { sender: { fullName: { contains: params.search, mode: 'insensitive' } } },
        { recipient: { fullName: { contains: params.search, mode: 'insensitive' } } },
      ],
    });
  }

  const [messages, unreadCount] = await Promise.all([
    prisma.message.findMany({
      where: { AND: andConditions },
      orderBy: { createdAt: 'desc' },
      include: MESSAGE_INCLUDE,
    }),
    prisma.message.count({
      where: { recipientId: params.userId, isRead: false },
    }),
  ]);

  return { messages, unreadCount };
}

export async function createMessage(params: {
  senderId: string;
  recipientId: string;
  subject: string;
  body: string;
  ipAddress?: string | null;
}) {
  const recipient = await prisma.user.findUnique({
    where: { id: params.recipientId },
    select: { id: true, isActive: true },
  });

  if (!recipient || !recipient.isActive) {
    throw new AppError(404, 'NOT_FOUND', 'Recipient user not found or inactive');
  }

  return prisma.$transaction(async (tx) => {
    const message = await tx.message.create({
      data: {
        senderId: params.senderId,
        recipientId: params.recipientId,
        subject: params.subject,
        body: params.body,
        isRead: false,
      },
      include: MESSAGE_INCLUDE,
    });

    await writeAuditLog(
      {
        actorId: params.senderId,
        action: 'MESSAGE_SENT',
        entityType: 'MESSAGE',
        entityId: message.id,
        metadata: { recipientId: params.recipientId },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return message;
  });
}

export async function updateMessageReadState(params: {
  messageId: string;
  userId: string;
  isRead: boolean;
}) {
  const existing = await prisma.message.findFirst({
    where: {
      id: params.messageId,
      recipientId: params.userId,
    },
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Message not found or read status cannot be modified');
  }

  return prisma.message.update({
    where: { id: existing.id },
    data: {
      isRead: params.isRead,
      readAt: params.isRead ? new Date() : null,
    },
    include: MESSAGE_INCLUDE,
  });
}

export async function addMessageReply(params: {
  messageId: string;
  senderId: string;
  body: string;
  ipAddress?: string | null;
}) {
  const existing = await prisma.message.findFirst({
    where: {
      id: params.messageId,
      OR: [{ recipientId: params.senderId }, { senderId: params.senderId }],
    },
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Message thread not found');
  }

  return prisma.$transaction(async (tx) => {
    const reply = await tx.messageReply.create({
      data: {
        messageId: existing.id,
        senderId: params.senderId,
        body: params.body,
      },
      include: {
        sender: { select: MESSAGE_USER_SELECT },
      },
    });

    // If the recipient replies to an unread message, mark it read cleanly
    if (existing.recipientId === params.senderId && !existing.isRead) {
      await tx.message.update({
        where: { id: existing.id },
        data: { isRead: true, readAt: new Date() },
      });
    }

    await writeAuditLog(
      {
        actorId: params.senderId,
        action: 'MESSAGE_REPLY_SENT',
        entityType: 'MESSAGE',
        entityId: existing.id,
        metadata: { replyId: reply.id },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    const updatedThread = await tx.message.findUniqueOrThrow({
      where: { id: existing.id },
      include: MESSAGE_INCLUDE,
    });

    return { reply, message: updatedThread };
  });
}
