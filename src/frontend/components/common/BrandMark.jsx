// ------------------------------------------------------------------------------------------
// Renderiza a marca Copa.gg como link para o início da aplicação.
// ------------------------------------------------------------------------------------------

// Cria o link de início com a marca e seu nome acessível.
function BrandMark() {
  return (
    <a className="brand" href="#" aria-label="Copa.gg início">
      <span className="brand-symbol">C</span>
      <span>
        copa<span className="brand-dot">.</span>gg
      </span>
    </a>
  );
}

export default BrandMark;
