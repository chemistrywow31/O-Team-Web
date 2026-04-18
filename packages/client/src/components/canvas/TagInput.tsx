import { useState } from "react";
import "./TagInput.css";

/** Props for the TagInput component. */
export interface TagInputProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
}

/**
 * TagInput renders a list of removable tag pills with an input field
 * for adding new tags. Tags are added on Enter or comma key press.
 */
export function TagInput({ tags, onChange, placeholder = "Add path..." }: TagInputProps): JSX.Element {
  const [inputValue, setInputValue] = useState("");

  const addTag = (value: string): void => {
    const trimmed = value.trim();
    if (trimmed && !tags.includes(trimmed)) {
      onChange([...tags, trimmed]);
    }
    setInputValue("");
  };

  const removeTag = (index: number): void => {
    onChange(tags.filter((_, i) => i !== index));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(inputValue);
    } else if (e.key === "Backspace" && inputValue === "" && tags.length > 0) {
      removeTag(tags.length - 1);
    }
  };

  return (
    <div className="tag-input">
      {tags.map((tag, index) => (
        <span key={`${tag}-${index}`} className="tag-input__tag">
          {tag}
          <button
            type="button"
            className="tag-input__remove"
            onClick={() => removeTag(index)}
            aria-label={`Remove ${tag}`}
          >
            &times;
          </button>
        </span>
      ))}
      <input
        type="text"
        className="tag-input__input"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={tags.length === 0 ? placeholder : ""}
        aria-label="Add tag"
      />
    </div>
  );
}
