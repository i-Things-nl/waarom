/** Leest een Server-Sent-Events-stream en geeft per gebeurtenis de `data`-regel(s) terug. */
export async function* leesSse(body: ReadableStream<Uint8Array>): AsyncIterable<string> {
  const decoder = new TextDecoder();
  let buffer = '';
  const lezer = body.getReader();
  try {
    for (;;) {
      const { done, value } = await lezer.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      yield* gebeurtenissen();
    }
    buffer += decoder.decode();
    buffer += '\n\n';
    yield* gebeurtenissen();
  } finally {
    lezer.releaseLock();
  }

  function* gebeurtenissen(): Generator<string> {
    buffer = buffer.replace(/\r\n/g, '\n');
    let einde: number;
    while ((einde = buffer.indexOf('\n\n')) >= 0) {
      const blok = buffer.slice(0, einde);
      buffer = buffer.slice(einde + 2);
      const data = blok
        .split('\n')
        .filter((regel) => regel.startsWith('data:'))
        .map((regel) => regel.slice(5).replace(/^ /, ''))
        .join('\n');
      if (data) yield data;
    }
  }
}
