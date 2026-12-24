import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import DOMPurify from "dompurify";

const clean = (html) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p",
      "br",
      "strong",
      "b",
      "i",
      "em",
      "u",
      "s",
      "strike",
      "del",
      "h2",
      "h3",
      "hr",
      "blockquote",
      "ul",
      "ol",
      "li",
    ],
    ALLOWED_ATTR: [],
  });
window.ChapterPaper = (node, html, onChange) => {
  const toolbar = node.querySelector(".paper-tools"),
    paper = node.querySelector(".paper-content");
  const buttons = [
    ["undo", "Отменить · Ctrl+Z", "↶"],
    ["redo", "Повторить · Ctrl+Shift+Z", "↷"],
    ["bold", "Полужирный · Ctrl+B", "<b>Ж</b>"],
    ["italic", "Курсив · Ctrl+I", "<i>К</i>"],
    ["underline", "Подчёркнутый · Ctrl+U", "<u>Ч</u>"],
    ["strike", "Зачёркнутый", "<s>А</s>"],
    ["heading", "Подзаголовок", "Н₂"],
    ["blockquote", "Цитата", "❝"],
    ["bulletList", "Список", "☷"],
    ["rule", "Разделитель сцен", "⁂"],
    ["clear", "Очистить форматирование", "Тₓ"],
    ["focus", "Режим без отвлечений", "⛶"],
  ];
  toolbar.innerHTML = buttons
    .map(
      ([k, label, ic]) =>
        `<button type="button" title="${label}" aria-label="${label}" data-format="${k}">${ic}</button>`,
    )
    .join("");
  const sync = ({ editor }) => {
    for (const btn of toolbar.children) {
      const k = btn.dataset.format;
      btn.setAttribute(
        "aria-pressed",
        k === "focus"
          ? node.classList.contains("paper-focus")
          : editor.isActive(k),
      );
      if (k === "undo" || k === "redo") btn.disabled = !editor.can()[k]();
    }
  };
  const editor = new Editor({
    element: paper,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: false,
        codeBlock: false,
        code: false,
      }),
    ],
    content: clean(html),
    editorProps: {
      attributes: {
        lang: "ru",
        role: "textbox",
        "aria-label": "Текст главы",
        "aria-multiline": "true",
        spellcheck: "true",
      },
      transformPastedHTML: clean,
    },
    onUpdate: () => onChange(),
    onTransaction: sync,
  });
  sync({ editor });
  const focus = (value) => {
    node.classList.toggle("paper-focus", value);
    document.body.classList.toggle("writing-chapter", value);
    sync({ editor });
    if (value) node.scrollTop = 0;
  };
  const escape = (e) => {
    if (e.key === "Escape" && !node.querySelector("dialog[open]")) focus(false);
  };
  document.addEventListener("keydown", escape);
  toolbar.onmousedown = (e) => e.preventDefault();
  toolbar.onclick = (e) => {
    const k = e.target.closest("button")?.dataset.format;
    if (!k) return;
    if (k === "focus") {
      focus(!node.classList.contains("paper-focus"));
      editor.commands.focus();
      return;
    }
    const chain = editor.chain().focus();
    if (k === "undo" || k === "redo") chain[k]().run();
    else if (k === "clear") chain.unsetAllMarks().clearNodes().run();
    else if (k === "rule") chain.setHorizontalRule().run();
    else if (k === "heading") chain.toggleHeading({ level: 2 }).run();
    else chain["toggle" + k[0].toUpperCase() + k.slice(1)]().run();
  };
  return {
    get value() {
      return editor.getText({ blockSeparator: "\n\n" });
    },
    set value(text) {
      editor.commands.setContent({
        type: "doc",
        content: text
          .split(/\r?\n/)
          .filter((x) => x.trim())
          .map((text) => ({
            type: "paragraph",
            content: [{ type: "text", text }],
          })),
      });
    },
    get html() {
      return clean(editor.getHTML());
    },
    set readOnly(value) {
      editor.setEditable(!value, false);
      toolbar.hidden = value;
    },
    destroy() {
      document.removeEventListener("keydown", escape);
      document.body.classList.remove("writing-chapter");
      editor.destroy();
    },
  };
};
