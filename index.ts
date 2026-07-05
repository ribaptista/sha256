import readline from 'readline';
import crypto from 'crypto';
import { encode } from 'fast-png';

const outputSizeBits = 256;
const outputSizeBytes = outputSizeBits / 8;
const inputSizeBits = 512;
const inputSizeBytes = inputSizeBits / 8;
const frameSizePixels = outputSizeBits * inputSizeBits;

function sha256(input: Buffer): Buffer {
  return crypto.createHash('sha256').update(input).digest();
}

function badHash1(input: Buffer): Buffer {
  // Just return the first 32 bytes (or zero-padded)
  const out = Buffer.alloc(32);
  input.copy(out, 0, 0, Math.min(32, input.length));
  return out;
}

function badHash2(input: Buffer): Buffer {
  const sum = input.reduce((a, b) => a + b, 0) % 256;
  return Buffer.alloc(32, sum); // Fill all 32 bytes with the sum
}

function badHash3(input: Buffer): Buffer {
  const out = Buffer.alloc(32);
  for (let i = 0; i < 32; i++) {
    out[i] = input[input.length - 1 - i] ?? 0;
  }
  return out;
}

function badHash4(input: Buffer): Buffer {
  let acc = 0;
  for (const byte of input) {
    acc ^= byte;
  }
  return Buffer.alloc(32, acc);
}

function badHash5(input: Buffer): Buffer {
  const out = Buffer.alloc(32);
  for (let i = 0; i < input.length; i++) {
    out[i % 32]! ^= (input[i]! << i % 8) | (input[i]! >>> (8 - (i % 8)));
  }
  return out;
}

const hash = sha256;

const input = new Uint8Array(inputSizeBytes);
// crypto.randomFillSync(input);

const inputBuffer = Buffer.from(input.buffer);
const originalHash = hash(inputBuffer);

const hammingDistance = (b1: Buffer, b2: Buffer) => {
  let diff = 0;
  for (let i = 0; i < outputSizeBytes; i++) {
    for (let j = 0; j < 8; j++) {
      const bit1 = (b1[i]! & (1 << j)) >>> j;
      const bit2 = (b2[i]! & (1 << j)) >>> j;
      diff += bit1 ^ bit2;
    }
  }

  return diff;
};

const xor = (b1: Buffer, b2: Buffer) => {
  const result = new Uint8Array(b1.length);
  for (let i = 0; i < b1.length; i++) {
    result[i] = b1[i]! ^ b2[i]!;
  }

  return result;
};

const copy = (
  source: Uint8Array,
  destination: Uint8Array,
  offset: number,
  size: number
) => {
  for (let i = 0, j = offset; i < size; i++, j++) {
    destination[j] = source[i]!;
  }
};

const renderNextFrame = (data: Uint8Array) => {
  var png = encode({
    data,
    width: outputSizeBits,
    height: inputSizeBits,
    channels: 1,
    depth: 1,
  });

  process.stdout.write('\x1b_Ga=T,f=100;');
  process.stdout.write(Buffer.from(png).toString('base64'));
  process.stdout.write('\x1b\\\n');
  // readline.moveCursor(process.stdout, -26, -25);
};

const frame = new Uint8Array(frameSizePixels / 8);

for (let i = 0; i < inputSizeBytes; i++) {
  for (let j = 0; j < 8; j++) {
    input[i]! ^= 1 << j;
    const flippedHash = hash(inputBuffer);
    input[i]! ^= 1 << j;
    const originalXorFlipped = xor(originalHash, flippedHash);
    copy(
      originalXorFlipped,
      frame,
      (i * 8 + j) * outputSizeBytes,
      outputSizeBytes
    );
  }
}

renderNextFrame(frame);

// const duration = 5;
// const fps = 24;
// const frameCount = duration * fps;

// for (let i = 0; i < frameCount; i++) {
//   const start = new Date().getTime();
//   renderNextFrame();
//   const now = new Date().getTime();
//   const delay = now - start;
//   await new Promise((resolve) => setTimeout(resolve, 1000 / fps - delay));
// }
