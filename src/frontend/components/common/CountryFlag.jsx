// ------------------------------------------------------------------------------------------
// Exibe a bandeira associada a um código de país válido e seu nome acessível.
// ------------------------------------------------------------------------------------------

const flags = import.meta.glob("../../flags/*.png", {
  eager: true,
  import: "default",
  query: "?no-inline",
});

// Valida o código do país antes de renderizar a bandeira correspondente.
function CountryFlag({ countryCode, countryName }) {
  if (typeof countryCode !== "string" || !/^[a-z]{2}$/i.test(countryCode)) {
    return null;
  }

  const code = countryCode.toUpperCase();
  const flagSrc = flags[`../../flags/${code}.png`];

  if (!flagSrc) {
    return null;
  }

  return (
    <img
      src={flagSrc}
      alt={countryName ?? code}
      width="14"
      height="14"
    />
  );
}

export default CountryFlag;
