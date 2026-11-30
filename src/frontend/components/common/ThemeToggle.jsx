// ------------------------------------------------------------------------------------------
// Exibe o controle para alternar entre os temas claro e escuro.
// ------------------------------------------------------------------------------------------

import Icon from "./Icon.jsx";

// Exibe o tema atual e aciona a alternância solicitada pelo componente pai.
function ThemeToggle({ theme, onToggle }) {
  const nextTheme = theme === "dark" ? "light" : "dark";
  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={onToggle}
      aria-label={`Ativar modo ${nextTheme === "dark" ? "noturno" : "diurno"}`}
      title={`Ativar modo ${nextTheme === "dark" ? "noturno" : "diurno"}`}
    >
      <Icon name={theme === "dark" ? "sun" : "moon"} />
    </button>
  );
}

export default ThemeToggle;
