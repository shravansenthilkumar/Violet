      (() => {
        const searchWrap = document.querySelector(".hero-search-wrap");
        const form = document.getElementById("hero-search-form");
        const input = document.getElementById("site-search");
        const resultsList = document.getElementById("hero-search-results");
        const statusBar = document.getElementById("hero-search-status");
        const statusCount = document.getElementById("hero-search-count");
        const clearBtn = document.getElementById("hero-search-clear");
        const SUPABASE_URL = "https://izflmgbszmghbpefwakn.supabase.co";
        const SUPABASE_ANON_KEY = "sb_publishable_GVJTu8Cc2OxlyJCM0I2hgQ_E5XAJ0Fw";
        const isSupabaseConfigured =
          Boolean(window.supabase) &&
          !SUPABASE_URL.includes("YOUR_PROJECT") &&
          !SUPABASE_ANON_KEY.includes("YOUR_PUBLISHABLE_KEY");
        const sb = isSupabaseConfigured
          ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
          : null;

        if (form && input && resultsList && statusBar && statusCount && clearBtn) {

        const categorySection = document.querySelector('section[aria-labelledby="categories-title"]');
        const categoryGrid = categorySection ? categorySection.querySelector("div") : null;
        const categoryCards = Array.from(document.querySelectorAll('section[aria-labelledby="categories-title"] .category-link'));

        const gallerySection = document.querySelector('section[aria-labelledby="gallery-title"]');
        const galleryCards = Array.from(
          document.querySelectorAll('.hospital-container article, .doctor-container article')
        );
        const galleryGrid = galleryCards.length ? galleryCards[0].parentElement : null;

        // Build searchable index directly from the cards on the page
        // (adding new hospital/clinic <article> cards automatically includes them in search)
        const indexedHospitals = galleryCards.map((el) => {
          const title = (el.querySelector("h4, strong")?.textContent || "").trim();
          const metaParts = Array.from(el.querySelectorAll("p, span"))
            .map((p) => p.textContent.trim())
            .filter(Boolean);
          const meta = metaParts.join(" • ");
          const searchText = `${title} ${meta} ${el.textContent}`.toLowerCase();
          return { type: "Hospital / Clinic", title, meta, searchText, el, originalDisplay: el.style.display };
        });

        const indexedCategories = categoryCards.map((el) => {
          const title = el.textContent.trim();
          const searchText = `${title} category`.toLowerCase();
          return { type: "Category", title, meta: "Healthcare Category", searchText, el, originalDisplay: el.style.display };
        });

        let activeIndex = -1;
        let currentSuggestions = [];
        let highlightTimer;

        function getOrCreateEmptyNotice(container, id, message) {
          if (!container) return null;
          let notice = document.getElementById(id);
          if (!notice) {
            notice = document.createElement("p");
            notice.id = id;
            notice.className = "search-empty-notice";
            notice.textContent = message;
            notice.hidden = true;
            container.appendChild(notice);
          }
          return notice;
        }

        const galleryEmptyNotice = getOrCreateEmptyNotice(
          galleryGrid,
          "gallery-search-empty",
          "No hospitals or clinics match your search."
        );
        const categoryEmptyNotice = getOrCreateEmptyNotice(
          categoryGrid,
          "category-search-empty",
          "No categories match your search."
        );

        function closeDropdown() {
          resultsList.hidden = true;
          input.setAttribute("aria-expanded", "false");
          activeIndex = -1;
        }

        function updateActiveOption() {
          const items = resultsList.querySelectorAll(".hero-search-item");
          items.forEach((item, index) => {
            const isSelected = index === activeIndex;
            item.setAttribute("aria-selected", String(isSelected));
            if (isSelected) {
              item.scrollIntoView({ block: "nearest" });
            }
          });
        }

        function focusTarget(el) {
          if (!el) return;
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.classList.add("search-match-highlight");
          clearTimeout(highlightTimer);
          highlightTimer = setTimeout(() => {
            el.classList.remove("search-match-highlight");
          }, 1600);
        }

        function renderDropdown(suggestions, query) {
          resultsList.innerHTML = "";
          currentSuggestions = suggestions;
          activeIndex = -1;

          if (!query) {
            closeDropdown();
            return;
          }

          if (!suggestions.length) {
            const empty = document.createElement("li");
            empty.className = "hero-search-empty";
            empty.textContent = `No matches found for "${query}"`;
            resultsList.appendChild(empty);
            resultsList.hidden = false;
            input.setAttribute("aria-expanded", "true");
            return;
          }

          suggestions.forEach((item, index) => {
            const li = document.createElement("li");
            li.className = "hero-search-item";
            li.setAttribute("role", "option");
            li.setAttribute("aria-selected", "false");

            const main = document.createElement("div");
            main.className = "hero-search-item-main";

            const title = document.createElement("span");
            title.className = "hero-search-item-title";
            title.textContent = item.title;

            const meta = document.createElement("span");
            meta.className = "hero-search-item-meta";
            meta.textContent = item.meta;

            const badge = document.createElement("span");
            badge.className = "hero-search-badge";
            badge.textContent = item.type;

            main.append(title, meta);
            li.append(main, badge);

            li.addEventListener("mousedown", (e) => {
              // Keep input focus from interfering before selection runs
              e.preventDefault();
              selectSuggestion(index);
            });

            resultsList.appendChild(li);
          });

          resultsList.hidden = false;
          input.setAttribute("aria-expanded", "true");
        }

        function selectSuggestion(index) {
          const item = currentSuggestions[index];
          if (!item) return;
          input.value = item.title;
          applySearch(item.title, { showDropdown: false });
          focusTarget(item.el);
        }

        function applySearch(rawQuery, { showDropdown = true } = {}) {
          const query = rawQuery.trim();
          const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
          const matchesTerms = (text) => terms.every((term) => text.includes(term));

          let hospitalMatches = 0;
          let categoryMatches = 0;
          const seenSuggestions = new Set();
          const suggestions = [];

          indexedHospitals.forEach((item) => {
            const matched = !terms.length || matchesTerms(item.searchText);
            item.el.style.display = matched ? item.originalDisplay : "none";
            if (matched) {
              hospitalMatches += 1;
              const key = `${item.type}|${item.title}|${item.meta}`.toLowerCase();
              if (terms.length && !seenSuggestions.has(key)) {
                seenSuggestions.add(key);
                suggestions.push(item);
              }
            }
          });

          indexedCategories.forEach((item) => {
            const matched = !terms.length || matchesTerms(item.searchText);
            item.el.style.display = matched ? item.originalDisplay : "none";
            if (matched) {
              categoryMatches += 1;
              const key = `${item.type}|${item.title}`.toLowerCase();
              if (terms.length && !seenSuggestions.has(key)) {
                seenSuggestions.add(key);
                suggestions.push(item);
              }
            }
          });

          if (galleryEmptyNotice) {
            galleryEmptyNotice.hidden = !(terms.length && hospitalMatches === 0);
          }
          if (categoryEmptyNotice) {
            categoryEmptyNotice.hidden = !(terms.length && categoryMatches === 0);
          }

          if (terms.length) {
            const total = hospitalMatches + categoryMatches;
            statusCount.textContent =
              total === 0
                ? `No results found for "${query}"`
                : `Showing ${hospitalMatches} hospital${hospitalMatches === 1 ? "" : "s"}/clinic${hospitalMatches === 1 ? "" : "s"} and ${categoryMatches} categor${categoryMatches === 1 ? "y" : "ies"} for "${query}"`;
            statusBar.hidden = false;
          } else {
            statusBar.hidden = true;
          }

          if (showDropdown) {
            renderDropdown(suggestions, query);
          } else {
            closeDropdown();
          }
        }

        input.addEventListener("input", () => {
          applySearch(input.value, { showDropdown: true });
        });

        input.addEventListener("search", () => {
          applySearch(input.value, { showDropdown: Boolean(input.value.trim()) });
        });

        input.addEventListener("focus", () => {
          if (input.value.trim()) {
            applySearch(input.value, { showDropdown: true });
          }
        });

        input.addEventListener("keydown", (e) => {
          if (e.key === "Escape") {
            closeDropdown();
            return;
          }
          if (resultsList.hidden || !currentSuggestions.length) return;

          if (e.key === "ArrowDown") {
            e.preventDefault();
            activeIndex = (activeIndex + 1) % currentSuggestions.length;
            updateActiveOption();
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            activeIndex = (activeIndex - 1 + currentSuggestions.length) % currentSuggestions.length;
            updateActiveOption();
          } else if (e.key === "Enter" && activeIndex >= 0) {
            e.preventDefault();
            selectSuggestion(activeIndex);
          }
        });

        form.addEventListener("submit", (e) => {
          e.preventDefault();
          applySearch(input.value, { showDropdown: false });

          const firstHospital = indexedHospitals.find((item) => item.el.style.display !== "none");
          const firstCategory = indexedCategories.find((item) => item.el.style.display !== "none");
          const target = firstHospital?.el || firstCategory?.el || gallerySection || categorySection;
          if (input.value.trim() && target) {
            focusTarget(target);
          }
        });

        clearBtn.addEventListener("click", () => {
          input.value = "";
          applySearch("", { showDropdown: false });
          input.focus();
        });

        document.addEventListener("click", (e) => {
          if (searchWrap && !searchWrap.contains(e.target)) {
            closeDropdown();
          }
        });
        }

        // Smooth press feedback & ripple animation for all buttons/interactive pills
        const animatedSelector = [
          "button",
          ".login-button",
          ".hero-search-clear",
          ".health-category",
          ".category-link",
          ".appointment-button",
          ".ad-cta",
          'a[href="#more"]',
          'a[href="#appointments"]',
          'a[href^="tel:"]',
        ].join(", ");

        const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

        function isLightBackground(el) {
          const rgb = getComputedStyle(el).backgroundColor.match(/\d+(\.\d+)?/g);
          if (!rgb || rgb.length < 3) return true;
          const alpha = rgb.length >= 4 ? Number(rgb[3]) : 1;
          if (alpha < 0.2) return true;
          const [r, g, b] = rgb.map(Number);
          return (r * 299 + g * 587 + b * 114) / 1000 > 165;
        }

        document.addEventListener("pointerdown", (e) => {
          if (e.button !== 0) return;
          const target = e.target.closest(animatedSelector);
          if (!target || target.disabled || prefersReducedMotion.matches) return;

          // Keep quick taps feeling smooth and springy
          target.classList.remove("is-pressed");
          void target.offsetWidth;
          target.classList.add("is-pressed");
          window.setTimeout(() => target.classList.remove("is-pressed"), 140);

          // Spawn soft expanding ripple from the click point
          if (getComputedStyle(target).position === "static") {
            target.classList.add("ripple-host");
          } else {
            target.style.overflow = "hidden";
          }

          const rect = target.getBoundingClientRect();
          const size = Math.max(rect.width, rect.height);
          const ripple = document.createElement("span");
          ripple.className = "btn-ripple";
          if (isLightBackground(target)) {
            ripple.classList.add("btn-ripple--dark");
          }
          ripple.style.width = `${size}px`;
          ripple.style.height = `${size}px`;
          ripple.style.left = `${e.clientX - rect.left}px`;
          ripple.style.top = `${e.clientY - rect.top}px`;

          target.appendChild(ripple);
          ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
        });

        // Smooth exit/entry transition when navigating between pages
        const transitionBar = document.createElement("div");
        transitionBar.className = "page-transition-bar";
        transitionBar.setAttribute("aria-hidden", "true");
        document.body.appendChild(transitionBar);

        let isNavigating = false;
        let navTimer;

        function resetPageTransition() {
          clearTimeout(navTimer);
          isNavigating = false;
          document.body.classList.remove("is-page-leaving");
        }

        function navigateWithTransition(href) {
          if (prefersReducedMotion.matches) {
            window.location.href = href;
            return;
          }
          if (isNavigating) return;
          isNavigating = true;
          document.body.classList.add("is-page-leaving");
          navTimer = window.setTimeout(() => {
            window.location.href = href;
          }, 220);
        }

        // Handle browser Back / Forward (bfcache) cleanly
        window.addEventListener("pageshow", resetPageTransition);

        function isInternalPageLink(link) {
          const rawHref = link.getAttribute("href");
          if (!rawHref || rawHref.startsWith("#")) return null;
          if (link.hasAttribute("download")) return null;
          if (link.target && link.target !== "_self") return null;

          let url;
          try {
            url = new URL(rawHref, window.location.href);
          } catch {
            return null;
          }

          if (url.protocol !== "http:" && url.protocol !== "https:" && url.protocol !== "file:") {
            return null;
          }
          if (url.protocol !== window.location.protocol) return null;
          if (url.protocol !== "file:" && url.host !== window.location.host) return null;

          // Skip links pointing to the exact same page
          if (url.pathname === window.location.pathname && url.search === window.location.search) {
            return null;
          }

          return url;
        }

        document.addEventListener("click", (e) => {
          if (e.defaultPrevented || e.button !== 0 || prefersReducedMotion.matches) return;
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

          const link = e.target.closest("a[href]");
          if (!link) return;

          const destination = isInternalPageLink(link);
          if (!destination) return;

          e.preventDefault();
          navigateWithTransition(destination.href);
        });

        // Auth helpers (Supabase)
        let currentUser = null;

        function setAuthMessage(text, type = "error") {
          const msgEl = document.getElementById("auth-message");
          if (!msgEl) return;
          if (!text) {
            msgEl.hidden = true;
            msgEl.textContent = "";
            msgEl.className = "auth-message";
            return;
          }
          msgEl.textContent = text;
          msgEl.className = `auth-message auth-message--${type}`;
          msgEl.hidden = false;
        }

        function ensureSupabaseReady() {
          if (sb) return true;
          setAuthMessage(
            "Supabase is not configured yet. Add your SUPABASE_URL and SUPABASE_ANON_KEY in script.js.",
            "info"
          );
          return false;
        }

        async function signUpUser(name, email, password) {
          if (!ensureSupabaseReady()) return;
          const { error } = await sb.auth.signUp({
            email,
            password,
            options: { data: { full_name: name } },
          });
          if (error) {
            setAuthMessage(error.message, "error");
            return;
          }
          setAuthMessage("Account created! Check your email to confirm your account.", "success");
        }

        async function loginUser(email, password) {
          if (!ensureSupabaseReady()) return;
          const { data, error } = await sb.auth.signInWithPassword({
            email,
            password,
          });
          if (error) {
            setAuthMessage(error.message, "error");
            return;
          }
          updateNavbar(data.user);
          setAuthMessage("Signed in successfully! Redirecting...", "success");
          window.setTimeout(() => navigateWithTransition("index.html"), 500);
        }

        async function logoutUser() {
          if (!sb) return;
          await sb.auth.signOut();
          updateNavbar(null);
        }

        async function resetPassword(email) {
          if (!ensureSupabaseReady()) return;
          if (!email) {
            setAuthMessage("Enter your email address above, then click Forgot password.", "info");
            document.getElementById("email")?.focus();
            return;
          }
          const { error } = await sb.auth.resetPasswordForEmail(email);
          if (error) {
            setAuthMessage(error.message, "error");
            return;
          }
          setAuthMessage("Password reset link sent! Check your email inbox.", "success");
        }

        // Keep navbar Login button synced without removing its SVG icon
        function updateNavbar(user) {
          currentUser = user || null;
          const btn = document.querySelector(".login-button");
          if (!btn) return;

          const label = currentUser
            ? currentUser.user_metadata?.full_name || currentUser.email
            : "Login";

          const textNode = Array.from(btn.childNodes).find(
            (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0
          );

          if (textNode) {
            textNode.textContent = `${label} `;
          } else {
            btn.prepend(document.createTextNode(`${label} `));
          }

          btn.title = currentUser ? "Click to sign out" : "Sign in or create an account";
          btn.setAttribute("aria-label", currentUser ? `Signed in as ${label}. Click to sign out` : "Login");
        }

        const loginBtn = document.querySelector(".login-button");
        if (loginBtn) {
          loginBtn.addEventListener("click", async () => {
            if (currentUser && sb) {
              const shouldLogout = window.confirm("Do you want to sign out?");
              if (shouldLogout) {
                await logoutUser();
              }
              return;
            }
            navigateWithTransition("login.html");
          });
        }

        // Wire up login.html Sign In / Sign Up form
        const authForm = document.getElementById("auth-form");
        if (authForm) {
          const authTitle = document.getElementById("auth-title");
          const authSubtitle = document.getElementById("auth-subtitle");
          const nameField = document.getElementById("name-field");
          const fullNameInput = document.getElementById("full-name");
          const emailInput = document.getElementById("email");
          const passwordInput = document.getElementById("password");
          const loginOptions = document.getElementById("login-options");
          const authSubmit = document.getElementById("auth-submit");
          const toggleText = document.getElementById("auth-toggle-text");
          const toggleLink = document.getElementById("auth-toggle-link");
          const forgotLink = document.getElementById("forgot-password-link");

          let isSignUpMode = window.location.hash === "#signup";

          function renderAuthMode() {
            setAuthMessage("");
            if (isSignUpMode) {
              document.title = "Sign Up";
              authTitle.textContent = "Create an account";
              authSubtitle.textContent = "Sign up to book appointments and manage care";
              nameField.hidden = false;
              fullNameInput.required = true;
              loginOptions.hidden = true;
              passwordInput.autocomplete = "new-password";
              passwordInput.placeholder = "Create a password (min 6 chars)";
              authSubmit.textContent = "Sign up";
              toggleText.textContent = "Already have an account?";
              toggleLink.textContent = "Sign in";
              toggleLink.setAttribute("href", "#login");
            } else {
              document.title = "Login";
              authTitle.textContent = "Welcome back";
              authSubtitle.textContent = "Sign in to continue to your account";
              nameField.hidden = true;
              fullNameInput.required = false;
              loginOptions.hidden = false;
              passwordInput.autocomplete = "current-password";
              passwordInput.placeholder = "Enter your password";
              authSubmit.textContent = "Sign in";
              toggleText.textContent = "Don't have an account?";
              toggleLink.textContent = "Sign up";
              toggleLink.setAttribute("href", "#signup");
            }
          }

          renderAuthMode();

          toggleLink.addEventListener("click", (e) => {
            e.preventDefault();
            isSignUpMode = !isSignUpMode;
            renderAuthMode();
          });

          forgotLink?.addEventListener("click", (e) => {
            e.preventDefault();
            resetPassword(emailInput.value.trim());
          });

          authForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            setAuthMessage("");

            const name = fullNameInput.value.trim();
            const email = emailInput.value.trim();
            const password = passwordInput.value;

            if (isSignUpMode && !name) {
              setAuthMessage("Please enter your full name.", "error");
              fullNameInput.focus();
              return;
            }
            if (!email || !email.includes("@")) {
              setAuthMessage("Please enter a valid email address.", "error");
              emailInput.focus();
              return;
            }
            if (password.length < 6) {
              setAuthMessage("Password must be at least 6 characters.", "error");
              passwordInput.focus();
              return;
            }

            const defaultBtnLabel = authSubmit.textContent;
            authSubmit.disabled = true;
            authSubmit.textContent = isSignUpMode ? "Creating account..." : "Signing in...";

            try {
              if (isSignUpMode) {
                await signUpUser(name, email, password);
              } else {
                await loginUser(email, password);
              }
            } finally {
              authSubmit.disabled = false;
              authSubmit.textContent = defaultBtnLabel;
            }
          });
        }

        // Interactive insurance logo selector on index.html
        const insuranceButtons = Array.from(document.querySelectorAll(".insurance-btn"));
        const insuranceStatus = document.getElementById("insurance-status");
        const insuranceSelectedText = document.getElementById("insurance-selected-text");
        const insuranceClearBtn = document.getElementById("insurance-clear-btn");

        if (insuranceButtons.length) {
          function updateInsuranceStatus() {
            const selected = insuranceButtons
              .filter((btn) => btn.getAttribute("aria-pressed") === "true")
              .map((btn) => btn.dataset.insurer)
              .filter(Boolean);

            if (!insuranceStatus || !insuranceSelectedText) return;
            if (!selected.length) {
              insuranceStatus.hidden = true;
              insuranceSelectedText.textContent = "";
              return;
            }
            insuranceSelectedText.textContent = `Selected: ${selected.join(", ")}`;
            insuranceStatus.hidden = false;
          }

          insuranceButtons.forEach((btn) => {
            btn.addEventListener("click", () => {
              const isSelected = btn.getAttribute("aria-pressed") === "true";
              btn.setAttribute("aria-pressed", String(!isSelected));
              updateInsuranceStatus();
            });
          });

          insuranceClearBtn?.addEventListener("click", () => {
            insuranceButtons.forEach((btn) => btn.setAttribute("aria-pressed", "false"));
            updateInsuranceStatus();
          });
        }

        // Recently Viewed tracker (saved in localStorage, max 5 items)
        const RECENT_STORAGE_KEY = "healthcare_recently_viewed";
        const recentSection = document.querySelector(".recently-viewed-section");
        const recentList = document.getElementById("recently-viewed-list");
        const recentEmpty = document.getElementById("recently-viewed-empty");
        const recentClearBtn = document.getElementById("recently-viewed-clear");

        function loadRecentItems() {
          try {
            const parsed = JSON.parse(localStorage.getItem(RECENT_STORAGE_KEY) || "[]");
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        }

        function saveRecentItems(items) {
          try {
            localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(items));
          } catch {
            // Ignore storage quota or privacy-mode errors
          }
        }

        function renderRecentlyViewed() {
          if (!recentList) return;
          const items = loadRecentItems();
          recentList.innerHTML = "";

          if (!items.length) {
            if (recentSection) recentSection.hidden = true;
            if (recentEmpty) recentEmpty.hidden = false;
            if (recentClearBtn) recentClearBtn.hidden = true;
            return;
          }

          if (recentSection) recentSection.hidden = false;
          if (recentEmpty) recentEmpty.hidden = true;
          if (recentClearBtn) recentClearBtn.hidden = false;

          items.forEach((item) => {
            const card = document.createElement("article");
            card.className = "recently-viewed-card";

            const wrapper = document.createElement(item.href ? "a" : "div");
            wrapper.className = "gallery-card-link";
            if (item.href) wrapper.setAttribute("href", item.href);

            const media = document.createElement("div");
            media.className = "gallery-card-media";
            if (item.imgSrc) {
              const img = document.createElement("img");
              img.src = item.imgSrc;
              img.alt = item.title;
              img.loading = "lazy";
              media.appendChild(img);
            } else {
              media.setAttribute("aria-hidden", "true");
              media.textContent = item.initials || "+";
            }

            const body = document.createElement("div");
            body.className = "gallery-card-body";

            const title = document.createElement("strong");
            title.textContent = item.title;

            const meta = document.createElement("span");
            meta.textContent = item.meta;

            const badge = document.createElement("span");
            badge.className = "recently-viewed-badge";
            badge.textContent = item.type;

            body.append(title, meta, badge);
            wrapper.append(media, body);
            card.appendChild(wrapper);
            recentList.appendChild(card);
          });
        }

        function recordRecentlyViewed(card) {
          const title = (card.querySelector("strong, h4")?.textContent || "").trim();
          if (!title) return;
          const meta = (card.querySelector(".gallery-card-body span")?.textContent || "").trim();
          const imgSrc = card.querySelector("img")?.getAttribute("src") || "";
          const href = card.querySelector("a.gallery-card-link")?.getAttribute("href") || "";
          const isDoctor = Boolean(card.closest(".doctor-container")) && !imgSrc;
          const type = isDoctor ? "Doctor" : "Hospital";
          const initials = isDoctor ? "Dr" : "+";

          const entry = { title, meta, imgSrc, href, type, initials };
          const filtered = loadRecentItems().filter(
            (existing) => !(existing.title === title && existing.type === type)
          );
          filtered.unshift(entry);
          saveRecentItems(filtered.slice(0, 5));
          renderRecentlyViewed();
        }

        if (recentList) {
          renderRecentlyViewed();

          document.addEventListener("click", (e) => {
            if (e.target.closest(".recently-viewed-section")) return;
            const card = e.target.closest(
              ".hospital-container .gallery-card, .doctor-container .gallery-card"
            );
            if (card) {
              recordRecentlyViewed(card);
            }
          });

          recentClearBtn?.addEventListener("click", () => {
            saveRecentItems([]);
            renderRecentlyViewed();
          });
        }

        if (sb) {
          sb.auth.getUser().then(({ data }) => updateNavbar(data?.user));
          sb.auth.onAuthStateChange((_event, session) => {
            updateNavbar(session?.user || null);
          });
        }
      })();