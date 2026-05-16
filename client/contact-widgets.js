// Contact Widgets - Floating Menu & Quick Contact Form

(function () {
  "use strict";

  // Initialize when DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initContactWidgets);
  } else {
    initContactWidgets();
  }

  function initContactWidgets() {
    createFloatingMenu();
    createQuickContactForm();
  }

  // Floating Menu Button
  function createFloatingMenu() {
    const menu = document.createElement("div");
    menu.id = "contact-floating-menu";
    menu.innerHTML = `
      <button class="floating-btn" aria-label="Menu de Contato">
        <span class="icon">☰</span>
      </button>
      <div class="floating-menu-items">
        <a href="tel:+351-example" class="menu-item" title="Telefonar">
          <span class="icon">📱</span>
          <span class="label">Telefonar</span>
        </a>
        <a href="https://wa.me/351-example" class="menu-item" title="WhatsApp" target="_blank">
          <span class="icon">💬</span>
          <span class="label">WhatsApp</span>
        </a>
        <a href="#contact-form" class="menu-item" title="Formulário">
          <span class="icon">📝</span>
          <span class="label">Contactar</span>
        </a>
      </div>
    `;
    document.body.appendChild(menu);

    // Toggle menu
    const btn = menu.querySelector(".floating-btn");
    const items = menu.querySelector(".floating-menu-items");
    btn.addEventListener("click", () => {
      items.classList.toggle("active");
    });

    // Close on click outside
    document.addEventListener("click", (e) => {
      if (!menu.contains(e.target)) {
        items.classList.remove("active");
      }
    });
  }

  // Quick Contact Form
  function createQuickContactForm() {
    const form = document.createElement("div");
    form.id = "contact-form";
    form.className = "quick-contact-form";
    form.innerHTML = `
      <div class="form-container">
        <div class="form-header">
          <h3>Contacte-nos</h3>
          <button class="close-btn" aria-label="Fechar formulário">×</button>
        </div>
        <form class="contact-form-element">
          <div class="form-group">
            <label for="contact-name">Nome *</label>
            <input type="text" id="contact-name" name="name" required placeholder="Seu nome">
          </div>
          <div class="form-group">
            <label for="contact-email">Email *</label>
            <input type="email" id="contact-email" name="email" required placeholder="seu@email.com">
          </div>
          <div class="form-group">
            <label for="contact-phone">Telefone</label>
            <input type="tel" id="contact-phone" name="phone" placeholder="+351 9XX XXX XXX">
          </div>
          <div class="form-group">
            <label for="contact-message">Mensagem *</label>
            <textarea id="contact-message" name="message" required placeholder="Descreva seu interesse..." rows="4"></textarea>
          </div>
          <button type="submit" class="submit-btn">Enviar</button>
        </form>
      </div>
    `;
    document.body.appendChild(form);

    // Close button
    const closeBtn = form.querySelector(".close-btn");
    closeBtn.addEventListener("click", () => {
      form.classList.remove("show");
    });

    // Form submission
    const formElement = form.querySelector(".contact-form-element");
    formElement.addEventListener("submit", (e) => {
      e.preventDefault();
      const formData = new FormData(formElement);
      const data = Object.fromEntries(formData);

      // Send to WhatsApp
      const message = `Nome: ${data.name}\nEmail: ${data.email}\nTelefone: ${data.phone}\nMensagem: ${data.message}`;
      const encoded = encodeURIComponent(message);
      window.open(`https://wa.me/?text=${encoded}`, "_blank");

      // Reset form
      formElement.reset();
      form.classList.remove("show");
    });

    // Show form when clicking contact menu item
    const contactBtn = document.querySelector(
      '.menu-item[href="#contact-form"]',
    );
    if (contactBtn) {
      contactBtn.addEventListener("click", (e) => {
        e.preventDefault();
        form.classList.add("show");
        form.querySelector('input[name="name"]').focus();
      });
    }
  }
})();
