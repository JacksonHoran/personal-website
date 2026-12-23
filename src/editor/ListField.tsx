'use client';

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useId, useState, type ReactNode } from 'react';
import { fieldId, useEditor, useField } from './context';

interface Props<T> {
  path: string;
  /** What one item is called, such as "bullet". */
  item: string;
  /** A new, empty item. */
  blank: T;
  max?: number;
  /** An optional list is removed from the content once it is empty. */
  optional?: boolean;
  children(path: string, index: number): ReactNode;
}

/** A list of anything. Items can be added, removed and reordered by mouse, touch or keyboard. */
export function ListField<T>({ path, item, blank, max = Infinity, optional, children }: Props<T>) {
  const { open, problems } = useEditor();
  const { value = [], set } = useField<T[]>(path);
  const context = useId();
  const keys = useItemKeys(value.length);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const change = (items: T[]) => set(optional && !items.length ? undefined : items);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = keys.ids.indexOf(Number(active.id));
    const to = keys.ids.indexOf(Number(over.id));
    keys.move(from, to);
    change(arrayMove(value, from, to));
  };
  const add = () => {
    change([...value, blank]);
    const added = `${path}.${value.length}`;
    // The new item has to exist before its first field can take the keyboard.
    requestAnimationFrame(() => open(added));
  };
  return (
    <div className="list" id={fieldId(path)} tabIndex={-1}>
      <DndContext id={context} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={keys.ids} strategy={verticalListSortingStrategy}>
          {value.map((_, i) => (
            <Row
              key={keys.ids[i]}
              id={keys.ids[i]!}
              name={`${item} ${i + 1}`}
              onRemove={() => {
                keys.remove(i);
                change(value.filter((_, j) => j !== i));
              }}
            >
              {children(`${path}.${i}`, i)}
            </Row>
          ))}
        </SortableContext>
      </DndContext>
      {problems.get(path) && <p className="problem">{problems.get(path)}</p>}
      <button type="button" className="add" onClick={add} disabled={value.length >= max}>
        Add {item}
      </button>
      {value.length >= max && <p className="hint">{max} is the most that fits here.</p>}
    </div>
  );
}

function Row({
  id,
  name,
  onRemove,
  children,
}: {
  id: number;
  name: string;
  onRemove(): void;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`row ${isDragging ? 'dragging' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button
        type="button"
        className="grip"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Move ${name}`}
      >
        <svg viewBox="0 0 10 16" aria-hidden="true">
          <path d="M3 3h0M7 3h0M3 8h0M7 8h0M3 13h0M7 13h0" />
        </svg>
      </button>
      <div className="row-body">{children}</div>
      <button type="button" className="remove" onClick={onRemove} aria-label={`Remove ${name}`}>
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 2l8 8M10 2l-8 8" />
        </svg>
      </button>
    </div>
  );
}

/** Gives each item an identity that follows it when it moves. Undo can change the length from outside. */
function useItemKeys(length: number) {
  const [state, setState] = useState(() => ({ ids: numbers(1, length), next: length + 1 }));
  let current = state;
  if (state.ids.length !== length) {
    const missing = Math.max(0, length - state.ids.length);
    current = {
      ids: [...state.ids.slice(0, length), ...numbers(state.next, missing)],
      next: state.next + missing,
    };
    setState(current);
  }
  const update = (ids: number[]) => setState((s) => ({ ...s, ids }));
  return {
    ids: current.ids,
    move: (from: number, to: number) => update(arrayMove(current.ids, from, to)),
    remove: (index: number) => update(current.ids.filter((_, i) => i !== index)),
  };
}

const numbers = (first: number, count: number) => Array.from({ length: count }, (_, i) => first + i);
