import Icon from "./Icon.jsx";

function UserMenu({ route }) {
  return (
    <details
      className="user-menu"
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
      <summary className="avatar" aria-label="Perfil de usuário">
        <Icon name="user" />
      </summary>
      <div className="user-menu-panel">
        <div className="user-menu-name">
          <strong>Usuário</strong>
          <span>Perfil de demonstração</span>
        </div>
        <button className="settings-link user-menu-profile" type="button" disabled>
          <Icon name="user" />
          <span>Perfil <small>Indisponível nesta prévia</small></span>
        </button>
        <a
          className="settings-link"
          href="#configuracoes"
          aria-current={route === "configuracoes" ? "page" : undefined}
          onClick={(event) => { event.currentTarget.closest("details").open = false; }}
        >
          <Icon name="settings" />
          <span>Configurações</span>
        </a>
        <button className="user-menu-logout" type="button" disabled>
          Sair <span>Indisponível nesta prévia</span>
        </button>
      </div>
    </details>
  );
}

export default UserMenu;
