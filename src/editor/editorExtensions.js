import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";

export const editorExtensions = [
  StarterKit,
  Image.configure({
    inline: false,
    allowBase64: true,
    HTMLAttributes: { class: "question-image" }
  }),
  Table.configure({ resizable: true }),
  TableRow,
  TableHeader,
  TableCell
];