import React, { useState, type JSX } from "react";
import Prism from "prismjs";
import "prismjs/themes/prism-tomorrow.css";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-python";
import Copy from "../icons/Copy";
import { Check } from "lucide-react";

interface Block {
  type: string;
  content?: string;
  lang?: string;
  level?: number;
  items?: Block[];
  lines?: string[];
  number?: number;
}

// Parse markdown content into blocks
const parseContent = (text: string): Block[] => {
  const lines = text.split("\n");
  const blocks: Block[] = [];

  let inCode = false;
  let codeLang = "";
  let codeLines: string[] = [];
  let inTable = false;
  let tableLines: string[] = [];

  lines.forEach((line) => {
    const codeMatch = line.match(/^```(\w+)?/);
    const hrMatch = line.match(/^---$/);
    const headingMatch = line.match(/^(#{1,6})\s+(.*)/);
    const blockquoteMatch = line.match(/^>\s+(.*)/);
    const olMatch = line.match(/^(\s*)(\d+)\.\s+(.*)/);
    const ulMatch = line.match(/^(\s*)[-*]\s+(.*)/);
    const tableMatch = line.match(/^\s*\|.*\|/);

    if (codeMatch) {
      if (!inCode) {
        inCode = true;
        codeLang = codeMatch[1] || "text";
      } else {
        blocks.push({ type: "code", lang: codeLang, content: codeLines.join("\n") });
        inCode = false;
        codeLang = "";
        codeLines = [];
      }
    } else if (inCode) {
      codeLines.push(line);
    } else if (tableMatch) {
      tableLines.push(line);
      inTable = true;
    } else {
      if (inTable) {
        blocks.push({ type: "table", lines: tableLines });
        tableLines = [];
        inTable = false;
      }

      if (hrMatch) blocks.push({ type: "hr" });
      else if (headingMatch)
        blocks.push({ type: "heading", level: headingMatch[1].length, content: headingMatch[2] });
      else if (blockquoteMatch)
        blocks.push({ type: "blockquote", content: blockquoteMatch[1] });
      else if (olMatch)
        blocks.push({ type: "ol", level: olMatch[1].length / 2, content: olMatch[3], number: parseInt(olMatch[2]) });
      else if (ulMatch)
        blocks.push({ type: "ul", level: ulMatch[1].length / 2, content: ulMatch[2] });
      else if (line.trim() !== "")
        blocks.push({ type: "text", content: line });
    }
  });

  if (tableLines.length > 0) blocks.push({ type: "table", lines: tableLines });
  if (codeLines.length > 0) blocks.push({ type: "code", lang: codeLang, content: codeLines.join("\n") });

  return blocks;
};

// Group sequential lists safely and handle nested sub-items
const groupLists = (blocks: Block[]): Block[] => {
  const grouped: Block[] = [];
  let currentList: Block | null = null;

  for (const block of blocks) {
    if (block.type === "ol" || block.type === "ul") {
      if (!currentList || currentList.type !== block.type) {
        currentList = { type: block.type, items: [], level: block.level || 0 };
        grouped.push(currentList);
      }
      // Only push the content, not the parent itself
      currentList.items!.push({ ...block, items: block.items || [] });
    } else {
      currentList = null;
      grouped.push(block);
    }
  }

  return grouped;
};

const renderFormattedText = (text: string) => {
  const tokens: any[] = [];
  let buffer = "";
  let i = 0;

  const pushBuffer = () => {
    if (buffer) {
      tokens.push({ type: "text", value: buffer });
      buffer = "";
    }
  };

  while (i < text.length) {
    // Inline code
    if (text[i] === "`") {
      pushBuffer();
      let j = i + 1;
      while (j < text.length && text[j] !== "`") j++;
      const code = text.substring(i + 1, j);
      tokens.push({ type: "code", value: code });
      i = j + 1;
      continue;
    }

    // Bold
    if (text[i] === "*" && text[i + 1] === "*") {
      pushBuffer();
      let j = i + 2;
      while (j < text.length && !(text[j] === "*" && text[j + 1] === "*")) j++;
      const bold = text.substring(i + 2, j);
      tokens.push({ type: "bold", value: bold });
      i = j + 2;
      continue;
    }

    // Italic
    if (text[i] === "*" && text[i + 1] !== "*") {
      pushBuffer();
      let j = i + 1;
      while (j < text.length && text[j] !== "*") j++;
      const italic = text.substring(i + 1, j);
      tokens.push({ type: "italic", value: italic });
      i = j + 1;
      continue;
    }

    buffer += text[i];
    i++;
  }

  pushBuffer();

  return tokens.map((t, idx) => {
    if (t.type === "code")
      return <code key={idx} className="inline-code bg-gray-200 px-1 py-0.5 rounded">{t.value}</code>;
    if (t.type === "bold")
      return <strong key={idx}>{renderFormattedText(t.value)}</strong>;
    if (t.type === "italic")
      return <em key={idx}>{renderFormattedText(t.value)}</em>;
    return t.value;
  });
};


// Render nested lists
const renderList = (blocks: Block[], type: "ol" | "ul") => {
  return React.createElement(
    type === "ol" ? "ol" : "ul",
    { className: type === "ol" ? "list-decimal pl-6 space-y-1" : "list-disc pl-6 space-y-1" },
    blocks.map((b, i) => (
      <li key={i}>
        {b.content && renderFormattedText(b.content)}
        {b.items && renderList(b.items, b.type as "ol" | "ul")}
      </li>
    ))
  );
};

// Render tables
const renderTable = (lines: string[]) => {
  if (lines.length < 2) return null;
  const headers = lines[0].split("|").map(h => h.trim()).filter(Boolean);
  const rows = lines.slice(2).map(line => line.split("|").map(c => c.trim()).filter(Boolean));
  return (
    <div className="overflow-x-auto my-2">
      <table className="border-collapse border border-gray-300 w-full text-sm">
        <thead className="bg-gray-100">
          <tr>{headers.map((h, i) => <th key={i} className="border border-gray-300 p-2 text-left">{renderFormattedText(h)}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri} className={ri % 2 === 0 ? "bg-white" : "bg-gray-50"}>
              {row.map((cell, ci) => <td key={ci} className="border border-gray-300 p-2">{renderFormattedText(cell)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// Render block
const renderBlock = (
  block: Block, 
  idx: number, 
  copiedIndex: number | null,
  handleCopy: (idx: number, text: string) => void
) => {
  const isCopied = copiedIndex === idx;

  switch (block.type) {
    case "text": return <p key={idx}>{renderFormattedText(block.content || "")}</p>;
    case "heading": {
      const Tag = `h${block.level}` as keyof JSX.IntrinsicElements;
      return <Tag key={idx} className={`font-bold mt-4 mb-2 text-${2 + (6 - (block.level || 1))}xl`}>{renderFormattedText(block.content || "")}</Tag>;
    }
    case "blockquote": return <blockquote key={idx} className="border-l-4 border-gray-400 pl-4 italic text-gray-700">{renderFormattedText(block.content || "")}</blockquote>;
    case "hr": return <hr key={idx} className="border-gray-300 my-4" />;
    case "code": {
      const lang = block.lang || "javascript";
      const html = Prism.highlight(block.content || "", Prism.languages[lang] || Prism.languages.javascript, lang);

      return (
        <div key={idx} className="relative bg-gray-800 rounded-2xl overflow-hidden">
          <div className="flex justify-between items-center bg-gray-700 px-3.5 py-1.5 font-normal text-white text-[12px]">
            <span>{block.lang || "text"}</span>
            <button 
              className="flex gap-1 items-center select-none py-1 cursor-pointer" 
              onClick={() => handleCopy(idx, block.content || "")}
            >
              {isCopied ? (
                <>
                  <Check className="text-green-400 size-4" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="size-4" />
                  <span>Copy code</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-4 overflow-x-auto">
            <code className={`language-${block.lang}`} dangerouslySetInnerHTML={{ __html: html }} />
          </pre>
        </div>
      );
    }
    case "table": return <div key={idx}>{renderTable(block.lines || [])}</div>;
    case "ul":
    case "ol": return <div key={idx}>{renderList(block.items || [block], block.type as "ol" | "ul")}</div>;
    default: return null;
  }
};

const MarkdownRenderer = ({ content = "" }) => {
  const parsed = parseContent(content);
  const grouped = groupLists(parsed);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

const handleCopy = (idx: number, text: string) => {
  navigator.clipboard.writeText(text).then(() => {
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  });
};

  return (
    <div className="ai-response space-y-4 text-sm">
      {grouped.map((b, idx) => renderBlock(b, idx, copiedIndex, handleCopy))}
    </div>
  );
};

export default MarkdownRenderer;
