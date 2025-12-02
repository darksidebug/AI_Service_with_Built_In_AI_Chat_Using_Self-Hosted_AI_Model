import Prism from "prismjs";
import "prismjs/themes/prism-tomorrow.css";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-python";
import Copy from "../icons/Copy";

const MarkdownRenderer = ({ content = '' }) => {
  const parseContent = (text: string) => {
    const lines = text.split("\n");
    const blocks: Array<any> = [];
    let inCode = false;
    let codeLang = "";
    let codeLines: string[] = [];
    let inTable = false;
    let tableLines: string[] = [];

    lines.forEach((line: string) => {
      const codeBlockStart = line.match(/^```(\w+)?/);
      const tableLine = line.match(/^\s*\|.*\|/);

      if (codeBlockStart) {
        if (!inCode) {
          inCode = true;
          codeLang = codeBlockStart[1] || "";
        } else {
          blocks.push({ type: "code", lang: codeLang, content: codeLines.join("\n") });
          inCode = false;
          codeLang = "";
          codeLines = [];
        }
      } else if (inCode) {
        codeLines.push(line);
      } else if (tableLine) {
        tableLines.push(line);
        inTable = true;
      } else {
        if (inTable) {
          // end of table
          blocks.push({ type: "table", lines: tableLines });
          tableLines = [];
          inTable = false;
        }
        if (line.trim() !== "") {
          blocks.push({ type: "text", content: line });
        }
      }
    });

    if (tableLines.length > 0) {
      blocks.push({ type: "table", lines: tableLines });
    }

    return blocks;
  };

  const handleCopy = (text: string) => navigator.clipboard.writeText(text);

  const renderFormattedText = (text: string) => {
    const codeParts = text.split(/(`[^`]+`)/g);
    return codeParts.map((part, idx) => {
      if (part.startsWith("`")) {
        return <code key={idx} className="inline-code bg-gray-200 px-1.5 py-0.5 rounded">{part.slice(1, -1)}</code>;
      } else {
        const boldParts = part.split(/(\*\*[^*]+\*\*)/g);
        return boldParts.map((b, i) => b.startsWith("**") ? <strong key={i}>{b.slice(2, -2)}</strong> : b);
      }
    });
  };

  const renderTable = (lines: string[]) => {
    if (lines.length < 2) return null;

    const headers = lines[0].split("|").map(h => h.trim()).filter(Boolean);
    const rows = lines.slice(2).map(line => line.split("|").map(c => c.trim()).filter(Boolean));

    return (
      <div className="overflow-x-auto my-2">
        <table className="border-collapse border border-gray-300 w-full text-[13px]">
          <thead className="bg-gray-100">
            <tr>
              {headers.map((h, i) => (
                <th key={i} className="border border-gray-300 p-2 text-left">{renderFormattedText(h)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri} >
                {row.map((cell, ci) => (
                  <td key={ci} className="border border-gray-300 p-2">{renderFormattedText(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const blocks = parseContent(content);

  return (
    <div className="ai-response space-y-4 text-[13px]">
      {blocks.map((block, idx) => {
        if (block.type === "text") {
          return <p key={idx}>{renderFormattedText(block.content)}</p>;
        } else if (block.type === "code") {
          const lang = block.lang || "javascript";
          const html = Prism.highlight(block.content, Prism.languages[lang] || Prism.languages.javascript, lang);

          return (
            <div key={idx} className="relative bg-gray-800 rounded-lg overflow-hidden text-[12px]">
              <div className="flex justify-between items-center bg-gray-700 px-3 py-1 font-normal text-white">
                <span>{block.lang || "text"}</span>
                <button
                  className="flex gap-1 items-center select-none py-1 cursor-pointer"
                  aria-label="Copy"
                  onClick={() => handleCopy(block.content)}
                >
                  <Copy className="size-4" />
                  Copy code
                </button>
              </div>
              <pre className="p-4 overflow-x-auto">
                <code
                  className={`language-${block.lang}`}
                  dangerouslySetInnerHTML={{ __html: html }}
                ></code>
              </pre>
            </div>
          );
        } else if (block.type === "table") {
          return <div key={idx}>{renderTable(block.lines)}</div>;
        }
      })}
    </div>
  );
};

export default MarkdownRenderer;
