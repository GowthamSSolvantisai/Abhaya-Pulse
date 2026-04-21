'use client';

import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { TrendingUp, Clock, CheckCircle2, AlertCircle } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { api } from '@/lib/api';
import { formatDate, getInitials, formatRelativeTime } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  progress: number;
  dueDate: string | null;
  creator: {
    firstName: string;
    lastName: string;
  };
}

interface TasksResponse {
  data: Task[];
  meta: {
    total: number;
  };
}

const statusConfig = {
  PENDING: { label: 'Pending', color: 'bg-yellow-500' },
  IN_PROGRESS: { label: 'In Progress', color: 'bg-blue-500' },
  COMPLETED: { label: 'Completed', color: 'bg-green-500' },
  DELAYED: { label: 'Delayed', color: 'bg-red-500' },
};

export default function ProgressPage() {
  const user = useAuthStore((state) => state.user);
  const isAssociate = user?.role === 'ASSOCIATE';

  const { data: myTasks, isLoading } = useQuery({
    queryKey: ['myTasks'],
    queryFn: () => api.get<TasksResponse>('/tasks/my-tasks', { limit: 20 }),
    enabled: isAssociate,
  });

  const { data: allTasks, isLoading: loadingAll } = useQuery({
    queryKey: ['progressTasks'],
    queryFn: () => api.get<TasksResponse>('/tasks', { limit: 20 }),
    enabled: !isAssociate,
  });

  const tasks = isAssociate ? myTasks : allTasks;
  const loading = isAssociate ? isLoading : loadingAll;

  const taskStats = tasks?.data
    ? {
        total: tasks.data.length,
        completed: tasks.data.filter((t) => t.status === 'COMPLETED').length,
        inProgress: tasks.data.filter((t) => t.status === 'IN_PROGRESS').length,
        delayed: tasks.data.filter((t) => t.status === 'DELAYED').length,
        avgProgress:
          tasks.data.length > 0
            ? Math.round(
                tasks.data.reduce((sum, t) => sum + t.progress, 0) / tasks.data.length
              )
            : 0,
      }
    : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Progress Tracking</h1>
        <p className="text-muted-foreground">
          {isAssociate
            ? 'Track your task progress and updates'
            : 'Monitor task progress across your team'}
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : taskStats ? (
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Tasks</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{taskStats.total}</div>
              <p className="text-xs text-muted-foreground">
                {taskStats.avgProgress}% average progress
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">In Progress</CardTitle>
              <Clock className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{taskStats.inProgress}</div>
              <p className="text-xs text-muted-foreground">Currently working on</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{taskStats.completed}</div>
              <p className="text-xs text-muted-foreground">Tasks finished</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Delayed</CardTitle>
              <AlertCircle className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{taskStats.delayed}</div>
              <p className="text-xs text-muted-foreground">Need attention</p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Task Progress</CardTitle>
          <CardDescription>
            Detailed progress for each task
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : tasks?.data && tasks.data.length > 0 ? (
            <div className="space-y-4">
              {tasks.data.map((task, index) => (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="flex items-center gap-4 p-4 rounded-lg border"
                >
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-3">
                      <h4 className="font-medium">{task.title}</h4>
                      <div
                        className={`h-2 w-2 rounded-full ${
                          statusConfig[task.status as keyof typeof statusConfig]?.color
                        }`}
                      />
                      <span className="text-sm text-muted-foreground">
                        {statusConfig[task.status as keyof typeof statusConfig]?.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>
                        Created by {task.creator.firstName} {task.creator.lastName}
                      </span>
                      {task.dueDate && (
                        <span>Due: {formatDate(task.dueDate)}</span>
                      )}
                    </div>
                  </div>
                  <div className="w-48 space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-medium">{task.progress}%</span>
                    </div>
                    <Progress value={task.progress} className="h-2" />
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-8">
              No tasks to display
            </p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
