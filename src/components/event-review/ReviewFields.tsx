import { Textarea } from "@/components/ui/textarea";
import type { AnswerValue, Question } from "./api";

export function ReviewFields({ questions, values, onChange, errorId }: {
  questions: Question[];
  values: Record<string, AnswerValue>;
  onChange: (id: string, value: AnswerValue) => void;
  errorId?: string;
}) {
  return <div className="space-y-5">
    {questions.map((question) => {
      const id = question.revisionId;
      const caption = <>{question.title} <span className="font-normal text-muted-foreground">({question.required ? "obrigatória" : "opcional"})</span></>;
      if (question.type === "text") return <label key={id} className="grid gap-2 text-sm font-medium">{caption}
        <Textarea rows={3} maxLength={1000} value={String(values[id] ?? "")} onChange={(event) => onChange(id, event.target.value)} />
      </label>;
      const isRating = question.type === "rating";
      const options = isRating ? [1, 2, 3, 4, 5] : [true, false];
      return <fieldset key={id} aria-describedby={errorId === id ? "review-field-error" : undefined} className="min-w-0">
        <legend className="mb-2 text-sm font-medium">{caption}</legend>
        <div className={isRating ? "grid grid-cols-5 gap-2" : "grid grid-cols-2 gap-2"}>
          {options.map((option) => <label key={String(option)} className="relative">
            <input className="peer sr-only" type="radio" name={`review-${id}`} value={String(option)}
              required={question.required} checked={values[id] === option} onChange={() => onChange(id, option)} />
            <span className="flex min-h-11 items-center justify-center rounded-md border text-sm peer-checked:border-primary peer-checked:bg-secondary peer-checked:font-semibold peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
              {typeof option === "boolean" ? (option ? "Sim" : "Não") : option}
            </span>
          </label>)}
        </div>
        {isRating && <div className="mt-1 flex justify-between text-xs text-muted-foreground"><span>Muito ruim</span><span>Excelente</span></div>}
      </fieldset>;
    })}
  </div>;
}
