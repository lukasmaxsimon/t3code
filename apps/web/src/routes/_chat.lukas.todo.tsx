// lukas: own route, see src/lukas/UPSTREAM-TOUCHES.md
import { createFileRoute } from "@tanstack/react-router";

import { TodoPage } from "../lukas/todo/TodoPage";

export const Route = createFileRoute("/_chat/lukas/todo")({
  component: TodoPage,
});
