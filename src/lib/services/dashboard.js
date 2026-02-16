import { prisma } from "@/lib/prisma";
import { addDays, startOfToday } from "date-fns";

export const getEmployeeDashboardData = async (userId) => {
    try {
        // 1. Count tasks grouped by status (single query)
        const statusCounts = await prisma.task.groupBy({
            by: ["status"],
            where: { assignedToId: userId },
            _count: {
                status: true,
            },
        });

        const countsByStatus = statusCounts.reduce((acc, item) => {
            acc[item.status] = item._count.status;
            return acc;
        }, {});

        const todoCount = countsByStatus.TODO || 0;
        const workingOnCount = countsByStatus.WORKING_ON || 0;
        const doneCount = countsByStatus.DONE || 0;

        const totalTasks = todoCount + workingOnCount + doneCount;
        const completionRate = totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 0;

        // 2 & 3. Fetch summary lists in parallel
        const [urgentTasks, upcomingDeadlines] = await Promise.all([
            prisma.task.findMany({
                where: {
                    assignedToId: userId,
                    priority: "URGENT",
                    status: { not: "DONE" },
                },
                orderBy: {
                    dueDate: "asc",
                },
                take: 5,
                select: {
                    id: true,
                    title: true,
                    dueDate: true,
                },
            }),
            prisma.task.findMany({
                where: {
                    assignedToId: userId,
                    dueDate: {
                        gte: startOfToday(),
                        lte: addDays(new Date(), 7),
                    },
                    status: { not: "DONE" },
                },
                orderBy: {
                    dueDate: "asc",
                },
                take: 5,
                select: {
                    id: true,
                    title: true,
                    dueDate: true,
                },
            }),
        ]);
      
        return {
            data: {
                taskCounts: {
                    todo: todoCount,
                    workingOn: workingOnCount,
                    done: doneCount,
                },
                completionRate,
                urgentTasks,
                upcomingDeadlines,
            },
        };
    } catch (err) {
        console.error("ERROR FETCHING DASHBOARD:", err);
        return { error: "Failed to fetch dashboard data" };
    }
};
