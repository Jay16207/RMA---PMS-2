-- CreateIndex
CREATE INDEX "Task_workflowStatus_dueDate_idx" ON "Task"("workflowStatus", "dueDate");
