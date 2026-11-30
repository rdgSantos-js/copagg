function Loader({ children, loading, label = "Carregando..." }) {
  return (
    <div className={`loader-container${loading ? " loader-container-active" : ""}`}>
      <div className="loader-content" aria-busy={loading} inert={loading ? true : undefined}>{children}</div>
      {loading && (
        <div className="loader-overlay" role="status" aria-label={label}>
          <span className="loader-spinner" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

export default Loader;
