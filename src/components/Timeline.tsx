// Línea de tiempo de un día (Hoy y vista de cualquier día). El arrastre está en DragList.

import type { Category, DayActivity, HHMM } from '@/data';
import type { Slot } from '@/domain/intervals';
import { toMinutes } from '@/domain/time';
import { DragList } from './DragList';
import { GapBlock, TimelineBlock } from './TimelineBlock';

interface Props {
  activities: DayActivity[];
  categoryOf: (id: string | null) => Category | undefined;
  /** Minutos actuales si es hoy; null en otros días. */
  nowMinutes: number | null;
  canCheck: boolean;
  onPress: (a: DayActivity) => void;
  onToggle?: (a: DayActivity) => void;
  /** Si está, las tareas se pueden arrastrar. `before`: hora de lo que queda debajo (null = al final). Devuelve si se guardó. */
  onMove?: (a: DayActivity, before: HHMM | null) => Promise<boolean>;
  /** Para bloquear el desplazamiento de la pantalla mientras se arrastra (nativo). */
  onDragChange?: (dragging: boolean) => void;
  /** Se llama con la posición del bloque actual (para desplazar la vista). */
  onNowLayout?: (y: number) => void;
}

export function Timeline({ activities, categoryOf, nowMinutes, canCheck, onPress, onToggle, onMove, onDragChange, onNowLayout }: Props) {
  const isNow = (s: Slot) => nowMinutes != null && toMinutes(s.start_time) <= nowMinutes && nowMinutes < toMinutes(s.end_time);

  return (
    <DragList
      activities={activities}
      onMove={onMove}
      onDragChange={onDragChange}
      onRowLayout={(item, y) => {
        if (isNow(item.kind === 'gap' ? item : item.activity)) onNowLayout?.(y);
      }}
      renderGap={(gap, dim) => <GapBlock gap={gap} isNow={isNow(gap)} dim={dim} />}
      renderActivity={(a, { start_time, end_time, lifted, noRoom, pressProps }) => (
        <TimelineBlock
          activity={{ ...a, start_time, end_time }}
          category={categoryOf(a.category_id)}
          isNow={isNow(a)}
          isPast={nowMinutes != null && toMinutes(a.end_time) <= nowMinutes}
          canCheck={canCheck}
          onPress={() => onPress(a)}
          onToggle={onToggle ? () => onToggle(a) : undefined}
          lifted={lifted}
          noRoom={noRoom}
          {...pressProps}
        />
      )}
    />
  );
}
