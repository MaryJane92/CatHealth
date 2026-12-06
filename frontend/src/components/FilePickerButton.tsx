/**
 * Кнопка выбора файлов (через скрытый input), без автоматической загрузки.
 * Позволяет выбрать один или несколько файлов и передать их в onFiles.
 */
import { useRef } from "react";
import { Button } from "antd";
import type { ButtonProps } from "antd";
import { PaperClipOutlined } from "@ant-design/icons";

interface Props extends Omit<ButtonProps, "onChange"> {
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
}

export function FilePickerButton({
  accept,
  multiple = true,
  onFiles,
  children,
  ...rest
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <Button
        icon={<PaperClipOutlined />}
        onClick={() => inputRef.current?.click()}
        {...rest}
      >
        {children}
      </Button>
      <input
        ref={inputRef}
        type="file"
        multiple={multiple}
        accept={accept}
        style={{ display: "none" }}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
    </>
  );
}
