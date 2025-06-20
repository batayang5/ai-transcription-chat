/**
 * ストリームをバッファに変換する
 * @param stream 読み込みストリーム
 * @returns バッファ
 */
export async function streamToBuffer(stream: any): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    
    stream.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
    
    stream.on('end', () => {
      resolve(Buffer.concat(chunks));
    });
    
    stream.on('error', (err: Error) => {
      reject(err);
    });
  });
}