import { useMemoryHealth } from "@/modules/memory/hooks/use-memory-health";
import { HealthFrame } from "./health-frame";
import { MemoryHealthRows } from "./memory-health-rows";

export function MemoryHealthCard() {
  const { pending, clear } = useMemoryHealth();

  if (!pending && clear) return null;

  return (
    <HealthFrame>
      <MemoryHealthRows />
    </HealthFrame>
  );
}
