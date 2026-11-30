// ------------------------------------------------------------------------------------------
// Apresenta o título, a descrição e uma ação opcional de uma seção.
// ------------------------------------------------------------------------------------------

// Renderiza o cabeçalho reutilizável de uma seção da interface.
function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <div className="section-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        {description && <p className="section-description">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export default SectionHeading;
