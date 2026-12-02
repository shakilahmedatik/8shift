export interface ShiftWeekResult {
  shiftedCount: number;
  nextSlots: string[];
}

/**
 * Reschedules missed (uncompleted) workout days earlier in the week forward into open
 * recovery/rest slots on or after `currentDayIndex` without overwriting completed days.
 */
export function shiftMissedDaysForward(params: {
  weekSlots: string[];
  completedDayIds: Set<string>;
  workoutDayIds: Set<string>;
  currentDayIndex: number;
}): ShiftWeekResult {
  const { weekSlots, completedDayIds, workoutDayIds, currentDayIndex } = params;
  const cutoff = Math.max(0, Math.min(6, currentDayIndex));
  const next = [...weekSlots];

  const missedSlots: { fromIdx: number; dayId: string }[] = [];
  for (let i = 0; i < cutoff; i++) {
    const slot = next[i];
    if (workoutDayIds.has(slot) && !completedDayIds.has(slot)) {
      missedSlots.push({ fromIdx: i, dayId: slot });
    }
  }

  if (missedSlots.length === 0) {
    return { shiftedCount: 0, nextSlots: next };
  }

  const openIndices: number[] = [];
  for (let i = cutoff; i < next.length; i++) {
    if (!workoutDayIds.has(next[i])) {
      openIndices.push(i);
    }
  }

  const moveCount = Math.min(missedSlots.length, openIndices.length);
  for (let m = 0; m < moveCount; m++) {
    const { fromIdx, dayId } = missedSlots[m];
    const targetIdx = openIndices[m];
    const displacedLabel = next[targetIdx] || "Rest";
    next[targetIdx] = dayId;
    next[fromIdx] = displacedLabel === dayId ? "Rest" : displacedLabel;
  }

  return { shiftedCount: moveCount, nextSlots: next };
}
