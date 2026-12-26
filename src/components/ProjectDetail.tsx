import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ArrowBigLeft, NotebookIcon, Trash2Icon } from "lucide-react";

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getCurrentUser } from "@/services/authService";

import { useToast } from "@/hooks/use-toast";
import TodoList from "./TodoList";
import { useGetProject, useTodos } from "@/api/querysApi";
import type { PriorityLevel, Todo } from "@/types";
import {
  useCreateTodo,
  useDeleteProject,
  useDeleteTodo,
  useUpdateProject,
  useUpdateTodo,
} from "@/api/mutationsApi";
import { useAuth } from "@/context/AuthProvider";
import Loading from "./Loading";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type PriorityFilter = "all" | PriorityLevel;

export default function ProjectDetail() {
  const { user } = useAuth();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: project, isLoading, isError } = useGetProject(id);
  const updateProjectMutation = useUpdateProject();
  const deleteProjectMutation = useDeleteProject();
  const createTodoMutation = useCreateTodo();
  const updateTodoMutation = useUpdateTodo();
  const deleteTodoMutation = useDeleteTodo(id, user?.id);
  const [notes, setNotes] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const { data: todos } = useTodos(id, user?.id);
  const { toast } = useToast();
  const allTodos = todos ?? [];
  const completedCount = allTodos.filter((todo) => todo.completed).length;
  const incompleteCount = allTodos.length - completedCount;
  const filteredTodos =
    priorityFilter === "all"
      ? allTodos
      : allTodos.filter((todo) => todo.priority === priorityFilter);

  useEffect(()=>{
    if(project?.notes){
      setNotes(project.notes);
    }
  },[project?.notes])

  const handleSaveNotes = async () => {
    if (!project) return;
    if (!notes) {
      toast({
        title: "Error",
        description: "Note can't be empty",
        variant: "destructive",
      });
      return;
    }
    try {
      await updateProjectMutation.mutateAsync({ id, notes });
      toast({
        title: "Success",
        description: "Note updated",
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };
  //todos
  const handleAddTodo = async (todo: Todo) => {
    try {
      const user = await getCurrentUser();
      if (!user) return;

      const newTodo = {
        ...todo,
        user_id: user.id,
        project_id: id,
      };

      if (Object.keys(newTodo).some((item) => item.trim() == "")) {
        alert("Empty values not allowed");
        return;
      }

      await createTodoMutation.mutateAsync(newTodo);
      toast({
        title: "Success",
        description: "Todo created",
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleUpdateTodo = async (id: string, updatedFields: Partial<Todo>) => {
    try {
      await updateTodoMutation.mutateAsync({ id, ...updatedFields });
      toast({
        title: "Success",
        description: "Todo updated",
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleDeleteTodo = async (id: string) => {
    try {
      await deleteTodoMutation.mutateAsync({ id });
      toast({
        title: "Success",
        description: "Todo Deleted",
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (projectId: string) => {
    try {
      const confirmDelete = window.confirm(
        "Are you sure you want to delete this project?"
      );
      if (!confirmDelete) return;

      await deleteProjectMutation.mutateAsync({ id: projectId });
      toast({
        title: "Success",
        description: "Project deleted!",
      });

      navigate("/");
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  if (isLoading) return <Loading />;
  if (!project || isError) return <p>Project not found.</p>;

  return (
    <div>
      <div className="flex justify-between">
        <div className="space-y-4">
          <div>
            <Button className="cursor-pointer" onClick={() => navigate("/")} variant="outline">
              <ArrowBigLeft className="w-4 h-4"></ArrowBigLeft>
              <span>Back Projects</span>
            </Button>
          </div>
          <h1 className="text-3xl font-semibold">{project.title}</h1>
          <p className="text-gray-600">{project.description}</p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="destructive"
            onClick={() => handleDelete(project.id)}
            className="flex gap-2"
          >
            <Trash2Icon className="text-white w-4 h-4"></Trash2Icon>
            <span>Delete Project</span>
          </Button>
          <Dialog>
            <DialogTrigger asChild>
              <Button className="flex gap-2">
                <NotebookIcon className="w-4 h-4 text-white"></NotebookIcon>
                <span>Check Note</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[625px]">
              <DialogHeader>
                <DialogTitle>Save Note</DialogTitle>
                <DialogDescription>
                  Here you can add a note to the related project.
                </DialogDescription>
              </DialogHeader>
              <div>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add your notes here..."
                  className="mt-2 max-h-[300px]"
                />
                <Button
                  disabled={updateProjectMutation.isPending}
                  onClick={handleSaveNotes}
                  className="mt-2"
                >
                  {updateProjectMutation.isPending ? "Saving..." : "Save Notes"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      <div className="mt-4 space-y-4 flex-1">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-2xl font-semibold">Todos</h2>
          <div className="flex items-center gap-2">
            <label
              htmlFor="todo-priority-filter"
              className="whitespace-nowrap text-sm text-muted-foreground"
            >
              Filter by priority
            </label>
            <Select
              value={priorityFilter}
              onValueChange={(value) =>
                setPriorityFilter(value as PriorityFilter)
              }
            >
              <SelectTrigger id="todo-priority-filter" className="w-40">
                <SelectValue placeholder="All priorities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">Total todos</p>
            <p className="mt-1 text-2xl font-semibold">{allTodos.length}</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">Completed</p>
            <p className="mt-1 text-2xl font-semibold">{completedCount}</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">Incomplete</p>
            <p className="mt-1 text-2xl font-semibold">{incompleteCount}</p>
          </div>
        </div>
        {filteredTodos.length === 0 && allTodos.length > 0 && (
          <p className="text-sm text-muted-foreground">
            No todos found for this priority.
          </p>
        )}
        <TodoList
          todos={filteredTodos}
          onUpdate={handleUpdateTodo}
          onAdd={handleAddTodo}
          onDelete={handleDeleteTodo}
        />
      </div>
    </div>
  );
}
