import { useNexus } from './useNexus';

export function useTasks() {
  const { state, createTask, updateTask, deleteTask, toggleTaskComplete } = useNexus();
  return {
    tasks: state.tasks,
    createTask,
    updateTask,
    deleteTask,
    toggleTaskComplete,
  };
}
