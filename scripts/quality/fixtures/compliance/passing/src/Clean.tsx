import { Button, DesignProvider, TextField } from "@kasitek-labs/design";
import "./clean.css";

export function Clean() {
  return (
    <DesignProvider mode="system" accent="teal" density="compact">
      <TextField label="Workspace name" />
      <Button variant="primary">Save</Button>
    </DesignProvider>
  );
}
