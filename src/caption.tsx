/**
 * caption.tsx — Caption perkata (karaoke) gaya Asal Mula.
 *
 * Pemakaian:
 *   import { Caption } from './caption';
 *   <Caption frame={frame} fps={30} />
 *   // atau timing sendiri: <Caption frame={frame} fps={fps} timing={timingJson} />
 *
 * Perilaku:
 * - Timing default diimpor dari ../voice/timing.json (hasil voice gTTS);
 *   prop `timing` menimpanya bila diberikan.
 * - Kalimat aktif ditampilkan per potongan maks 5 kata (satu baris),
 *   potongan berganti mengikuti kata yang sedang dibaca.
 * - Teks putih tebal ber-outline hitam, kata aktif kuning.
 * - Posisi di sepertiga bawah layar (baris caption di ±72% tinggi),
 *   subjek di tengah frame tidak tertutup.
 * - Di jeda antar-kalimat pendek (<1 detik) potongan terakhir tetap
 *   tampil tanpa kata aktif, supaya caption tidak berkedip.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import timingBawaan from '../voice/timing.json';

export interface CaptionWord {
  word: string;
  /** Detik mulai kata dibaca. */
  start: number;
  /** Detik kata selesai dibaca. */
  end: number;
}

export interface CaptionSentence {
  index?: number;
  beat?: string;
  text: string;
  start: number;
  end: number;
  words: CaptionWord[];
}

export interface CaptionTiming {
  duration?: number;
  sentences: CaptionSentence[];
}

export interface CaptionProps {
  /** Frame Remotion saat ini. */
  frame: number;
  /** Frame per detik komposisi. Default 30. */
  fps?: number;
  /** Timing caption; default ../voice/timing.json. */
  timing?: CaptionTiming;
  /** Maks kata tampil dalam satu baris/potongan. Default 5. */
  maxWordsPerLine?: number;
  /** Ukuran font (px pada kanvas 1080×1920). Default 56. */
  fontSize?: number;
}

const TIMING_BAWAAN = timingBawaan as unknown as CaptionTiming;

const PUTIH = '#ffffff';
const KUNING = '#ffd400';
const HITAM = '#000000';

/** Potong daftar kata jadi kelompok maks `maks` kata, urut. */
export function potongKata(words: CaptionWord[], maks: number): CaptionWord[][] {
  const ukuran = Math.max(1, Math.floor(maks));
  const potongan: CaptionWord[][] = [];
  for (let i = 0; i < words.length; i += ukuran) {
    potongan.push(words.slice(i, i + ukuran));
  }
  return potongan;
}

export const Caption: React.FC<CaptionProps> = ({
  frame,
  fps = 30,
  timing = TIMING_BAWAAN,
  maxWordsPerLine = 5,
  fontSize = 56,
}) => {
  const waktu = frame / fps;
  const sentences = timing.sentences;

  // Kalimat aktif; bila sedang jeda pendek, tahan kalimat sebelumnya.
  let kalimat: CaptionSentence | null = null;
  let kataAktif: CaptionWord | null = null;
  for (const s of sentences) {
    if (waktu >= s.start && waktu < s.end) {
      kalimat = s;
      kataAktif =
        s.words.find((w) => waktu >= w.start && waktu < w.end) ?? null;
      break;
    }
    if (waktu >= s.end && waktu - s.end < 1) {
      kalimat = s; // jeda antar-beat/kalimat: tahan, tanpa kata aktif
    }
    if (s.start > waktu) break;
  }

  if (!kalimat || kalimat.words.length === 0) {
    return null;
  }

  // Potongan (maks 5 kata) yang memuat kata aktif; saat jeda, potongan terakhir.
  const potongan = potongKata(kalimat.words, maxWordsPerLine);
  const indeksAktif = kataAktif ? kalimat.words.indexOf(kataAktif) : -1;
  const tampil =
    indeksAktif >= 0
      ? potongan[Math.floor(indeksAktif / Math.max(1, maxWordsPerLine))]
      : potongan[potongan.length - 1];

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          // Sepertiga bawah: baris caption mulai di 72% tinggi layar,
          // jauh di bawah subjek tengah.
          top: '72%',
          padding: '0 64px',
          boxSizing: 'border-box',
          textAlign: 'center',
          // Flex + gap: jarak antar kata dijamin layout, tidak bergantung
          // margin/whitespace JSX. (Sebelumnya marginRight 0,28em habis
          // dimakan scale kata aktif -> "Rianmelepas" di still QC.)
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          columnGap: '0.36em',
          rowGap: '0.08em',
          fontFamily:
            "'Arial Black', Arial, Helvetica, sans-serif",
          fontWeight: 900,
          fontSize,
          lineHeight: 1.15,
          letterSpacing: '0.01em',
        }}
      >
        {tampil.map((w, i) => {
          const aktif = w === kataAktif;
          return (
            <span
              key={`${w.start}-${i}`}
              style={{
                display: 'inline-block',
                whiteSpace: 'nowrap',
                color: aktif ? KUNING : PUTIH,
                WebkitTextStroke: `2px ${HITAM}`,
                textShadow: [
                  `0 3px 0 ${HITAM}`,
                  `3px 0 0 ${HITAM}`,
                  `-3px 0 0 ${HITAM}`,
                  `0 -3px 0 ${HITAM}`,
                  '0 6px 18px rgba(0,0,0,0.45)',
                ].join(', '),
                // Scale kecil saja: 1.07 dulu memakan celah antar kata
                // (transform tidak mengubah layout). Gap 0,36em di parent
                // menyisakan jarak bersih walau kata aktif membesar.
                transform: aktif ? 'scale(1.04)' : 'scale(1)',
              }}
            >
              {w.word}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export default Caption;
