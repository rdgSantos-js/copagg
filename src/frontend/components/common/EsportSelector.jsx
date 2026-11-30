// ------------------------------------------------------------------------------------------
// Permite selecionar os esports ativos que serão considerados nas listas de partidas.
// ------------------------------------------------------------------------------------------

// Renderiza o menu de seleção de jogos e sincroniza as escolhas com o componente pai.
function EsportSelector({ esports, selected, onChange }) {
  const allSelected = esports.every((esport) => selected.includes(esport.id));
  const label = allSelected
    ? "Todos os jogos"
    : selected.length === 0
      ? "Nenhum jogo"
      : selected.length === 1
        ? esports.find((esport) => esport.id === selected[0])?.label
        : `${selected.length} jogos`;

  // Alterna a presença de um jogo na seleção atual.
  function toggleEsport(id) {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  }

  return (
    <details
      className="esport-selector"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary").focus();
        }
      }}
    >
      <summary className="esport-selector-trigger" aria-label={`Filtrar esports: ${label}`}>
        <span>{label}</span>
      </summary>
      <div
        className="esport-selector-menu"
        role="group"
        aria-label="Esports acompanhados"
        onPointerDown={(event) => {
          if (event.target.closest("label") && event.target.tagName !== "INPUT") {
            event.preventDefault();
          }
        }}
      >
        <label>
          <input
            type="checkbox"
            checked={allSelected}
            onChange={() => onChange(allSelected ? [] : esports.map((esport) => esport.id))}
          />
          Todos os jogos
        </label>
        {esports.map((esport) => (
          <label key={esport.id}>
            <input
              type="checkbox"
              checked={selected.includes(esport.id)}
              onChange={() => toggleEsport(esport.id)}
            />
            <span style={{ fontFamily: '"FontePrimaria", Arial, sans-serif' }}>{esport.label}</span>
          </label>
        ))}
      </div>
    </details>
  );
}

export default EsportSelector;
