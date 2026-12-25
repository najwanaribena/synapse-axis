import { useEffect } from "react";

/** Judul tab browser: nama aplikasi, satu tanda pisah, lalu nama halamannya, misalnya "Synapse - Jadwal Hackathon Nusantara 2027". Cukup satu pemanggil per halaman. */
export function useTitle(...words: (string | false | undefined)[]) {
  const title = ["Synapse", words.filter(Boolean).join(" ")].filter(Boolean).join(" - ");
  useEffect(() => {
    document.title = title;
  }, [title]);
}
