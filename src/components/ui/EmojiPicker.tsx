/** Grille de choix d'emoji (boutons radio natifs, aucun JS nécessaire). */
export function EmojiPicker({ name, options, defaultValue }: { name: string; options: string[]; defaultValue: string }) {
  return (
    <fieldset className="grid grid-cols-6 gap-2">
      {options.map((emoji) => (
        <label key={emoji} className="cursor-pointer">
          <input type="radio" name={name} value={emoji} defaultChecked={emoji === defaultValue} className="peer sr-only" />
          <span className="grid aspect-square place-items-center rounded-xl bg-white/5 text-2xl ring-1 ring-white/10 transition peer-checked:bg-yellow-400/20 peer-checked:ring-2 peer-checked:ring-yellow-400 peer-focus-visible:ring-2 peer-focus-visible:ring-white">
            {emoji}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export const AVATARS = ["😎", "🦊", "🐼", "🐙", "🐸", "🦄", "🐻", "🐯", "🐵", "👽", "🤖", "🦖"];
export const ROOM_EMOJIS = ["🔥", "🏋️", "🎉", "🍕", "⚡", "🌍", "🎮", "📸", "🧠", "💪", "🌈", "🚀"];
