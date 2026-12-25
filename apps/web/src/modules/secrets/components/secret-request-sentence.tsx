import { VisibleText } from "@/components/ui/display/visible-text";

interface SecretRequestSentenceProps {
  text: string;
  names: Record<string, string>;
}

export function SecretRequestSentence({ text, names }: SecretRequestSentenceProps) {
  return text
    .split(/(\{\w+\})/)
    .filter(Boolean)
    .map((part) => {
      const name = names[part.slice(1, -1)];
      return name === undefined ? (
        part
      ) : (
        <bdi key={part} className="font-semibold">
          <VisibleText text={name} />
        </bdi>
      );
    });
}
