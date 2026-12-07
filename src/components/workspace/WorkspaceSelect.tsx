import { Children, isValidElement, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type OptionProps = { value?: string | number; disabled?: boolean; children?: ReactNode };

type Props = Omit<ComponentPropsWithoutRef<typeof SelectTrigger>, "value" | "onChange" | "children"> & {
  value: string | number;
  onChange: (value: string) => void;
  children: ReactNode;
  required?: boolean;
  name?: string;
};

// Radix forbids an empty item value, but native <option value=""> is common.
const EMPTY = "__empty__";

const textOf = (node: ReactNode): string =>
  Children.toArray(node)
    .map((child) => (typeof child === "string" || typeof child === "number" ? String(child) : isValidElement<OptionProps>(child) ? textOf(child.props.children) : ""))
    .join("")
    .trim();

const encode = (value: string) => (value === "" ? EMPTY : value);
const decode = (value: string) => (value === EMPTY ? "" : value);

/** Native-select-shaped wrapper around the app's Radix select, so Firefox gets the same dropdown as the accent picker. */
export function WorkspaceSelect({ value, onChange, children, disabled, required, name, ...triggerProps }: Props) {
  const options = Children.toArray(children)
    .filter(isValidElement<OptionProps>)
    .map((child) => {
      const label = textOf(child.props.children);
      return { value: child.props.value === undefined ? label : String(child.props.value), label, disabled: child.props.disabled };
    });

  return (
    <Select value={encode(String(value))} onValueChange={(next) => onChange(decode(next))} disabled={disabled} required={required} name={name}>
      <SelectTrigger {...triggerProps}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={encode(option.value)} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
