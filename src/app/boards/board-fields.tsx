import { Field } from "@/components/ui";
import { BOARD_COLORS, COLOR_CLASS, MAX_NAME, type BoardColor } from "@/lib/board-model";

type Props = { title?: string; color?: BoardColor };

/** Name and color, shared by the new board and board settings forms. */
export function BoardFields({ title, color = BOARD_COLORS[0] }: Props) {
  return (
    <>
      <Field
        label="Name"
        name="title"
        defaultValue={title}
        maxLength={MAX_NAME}
        autoComplete="off"
        autoFocus
      />
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Color</legend>
        <div className="flex gap-3">
          {BOARD_COLORS.map((option) => (
            <label key={option} className="cursor-pointer">
              <input
                type="radio"
                name="color"
                value={option}
                defaultChecked={option === color}
                className="peer sr-only"
              />
              <span
                className={`block size-11 rounded-[3px] outline-offset-3 peer-checked:outline-2 peer-checked:outline-ink peer-focus-visible:outline-3 peer-focus-visible:outline-accent ${COLOR_CLASS[option]}`}
              />
              <span className="sr-only">{option}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

export function readBoardFields(form: HTMLFormElement) {
  const data = new FormData(form);
  return {
    title: String(data.get("title")).trim(),
    color: String(data.get("color")) as BoardColor,
  };
}
