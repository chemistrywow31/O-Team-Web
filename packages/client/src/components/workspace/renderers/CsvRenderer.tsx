/** Props for the CsvRenderer component. */
export interface CsvRendererProps {
  /** Raw CSV content string */
  content: string;
}

/** Maximum number of data rows to display. */
const MAX_ROWS = 1000;

/**
 * Parse a single CSV line, handling quoted fields that may contain commas.
 * Uses regex to split on commas that are not inside double quotes.
 *
 * @param line - A single line of CSV text
 * @returns Array of field values
 */
function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  const regex = /(?:^|,)("(?:[^"]|"")*"|[^,]*)/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    let value = match[1];
    // Remove surrounding quotes and unescape doubled quotes
    if (value.startsWith('"') && value.endsWith('"')) {
      value = value.slice(1, -1).replace(/""/g, '"');
    }
    fields.push(value);
  }

  return fields;
}

/**
 * CsvRenderer parses CSV content and renders it as an HTML table.
 * The first row is treated as headers (thead). Data rows are capped at MAX_ROWS (1000).
 * A truncation notice is shown when rows exceed the limit.
 */
export function CsvRenderer({ content }: CsvRendererProps): JSX.Element {
  const lines = content.split(/\r?\n/).filter((line) => line.trim() !== "");

  if (lines.length === 0) {
    return <div className="csv-renderer csv-renderer--empty">Empty CSV file</div>;
  }

  const headers = parseCsvLine(lines[0]);
  const dataLines = lines.slice(1);
  const totalRows = dataLines.length;
  const displayRows = dataLines.slice(0, MAX_ROWS);

  return (
    <div className="csv-renderer">
      <table className="csv-renderer__table">
        <thead>
          <tr>
            {headers.map((header, i) => (
              <th key={i}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {displayRows.map((line, rowIndex) => {
            const cells = parseCsvLine(line);
            return (
              <tr key={rowIndex}>
                {cells.map((cell, cellIndex) => (
                  <td key={cellIndex}>{cell}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {totalRows > MAX_ROWS && (
        <div className="csv-renderer__truncation">
          Showing first {MAX_ROWS.toLocaleString()} of {totalRows.toLocaleString()} rows
        </div>
      )}
    </div>
  );
}
