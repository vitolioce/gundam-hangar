import { Monitor, Moon, Sun } from "lucide-react";
import { useId, useSyncExternalStore } from "react";
import { themeChangeEvent, themePreference, themePreferences, themeRequestEvent } from "../lib/theme";

const options = {
  system: { label: "System", Icon: Monitor },
  light: { label: "Light", Icon: Sun },
  dark: { label: "Dark", Icon: Moon },
};

function subscribe(listener: () => void) {
  window.addEventListener(themeChangeEvent, listener);
  return () => window.removeEventListener(themeChangeEvent, listener);
}

export default function ThemeSwitcher() {
  const id = useId();
  const preference = useSyncExternalStore(subscribe,
    () => themePreference(document.documentElement.dataset.themePreference), () => "system");
  return <fieldset className="theme-switcher" aria-describedby={id}>
    <legend>Appearance</legend>
    <div className="theme-options">
      {themePreferences.map(value => {
        const { label, Icon } = options[value];
        return <label key={value}>
          <input type="radio" name={`appearance-${id}`} value={value} checked={preference === value}
            onChange={() => window.dispatchEvent(new CustomEvent(themeRequestEvent, { detail: value }))} />
          <span><Icon size={18} aria-hidden="true" />{label}</span>
        </label>;
      })}
    </div>
    <p id={id}>System follows your device settings.</p>
  </fieldset>;
}
