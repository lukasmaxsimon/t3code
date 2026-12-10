// lukas: own route, see src/lukas/UPSTREAM-TOUCHES.md
import { createFileRoute } from "@tanstack/react-router";

import { SplitPage } from "../lukas/split/SplitPage";

export const Route = createFileRoute("/_chat/lukas/split")({
  component: SplitPage,
});
