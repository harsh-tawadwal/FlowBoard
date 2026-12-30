import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { getAccessToken, getApiBase } from '../lib/api';
import { useUiStore } from '../stores/uiStore';
import type { Task } from '../types';

export function useSocket(orgId: string | null, projectId: string | null, isAuthenticated: boolean) {
  const queryClient = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const setSocketStatus = useUiStore((s) => s.setSocketStatus);

  useEffect(() => {
    const token = getAccessToken();
    if (!isAuthenticated || !token) {
      setSocketStatus('disconnected');
      return;
    }

    setSocketStatus('connecting');
    const socket = io(getApiBase() || undefined, {
      path: '/socket.io',
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1200,
    });
    socketRef.current = socket;

    const joinRooms = () => {
      const state = useUiStore.getState();
      if (state.selectedOrgId) {
        socket.emit('org:join', state.selectedOrgId);
      }
      if (state.selectedProjectId) {
        socket.emit('project:join', state.selectedProjectId);
      }
    };

    socket.on('connect', () => {
      setSocketStatus('connected');
      joinRooms();
    });

    socket.on('disconnect', () => {
      setSocketStatus('disconnected');
    });

    socket.on('reconnect', () => {
      setSocketStatus('connected');
      joinRooms();
      // Re-sync authoritative state after reconnect
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['task-detail'] });
      queryClient.invalidateQueries({ queryKey: ['task-activity'] });
    });

    const invalidateOverview = () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    };

    socket.on('task:created', (task: Task) => {
      queryClient.invalidateQueries({ queryKey: ['tasks', task.projectId] });
      invalidateOverview();
    });

    socket.on('task:updated', (task: Task) => {
      queryClient.invalidateQueries({ queryKey: ['tasks', task.projectId] });
      queryClient.invalidateQueries({ queryKey: ['task-detail', task.id] });
      invalidateOverview();
    });

    socket.on('task:moved', (task: Task) => {
      queryClient.invalidateQueries({ queryKey: ['tasks', task.projectId] });
      queryClient.invalidateQueries({ queryKey: ['task-detail', task.id] });
      invalidateOverview();
    });

    socket.on('task:deleted', (payload: { id: string; projectId: string }) => {
      queryClient.invalidateQueries({ queryKey: ['tasks', payload.projectId] });
      if (useUiStore.getState().activeTaskId === payload.id) {
        useUiStore.getState().setActiveTaskId(null);
      }
      invalidateOverview();
    });

    socket.on('comment:created', (comment: { taskId: string }) => {
      queryClient.invalidateQueries({ queryKey: ['task-detail', comment.taskId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    });

    socket.on('activity:created', (activity: { taskId: string }) => {
      queryClient.invalidateQueries({ queryKey: ['task-activity', activity.taskId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketStatus('disconnected');
    };
  }, [isAuthenticated, queryClient, setSocketStatus]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !socket.connected || !orgId) return;
    socket.emit('org:join', orgId);
  }, [orgId]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !socket.connected || !projectId) return;
    socket.emit('project:join', projectId);
  }, [projectId]);
}
