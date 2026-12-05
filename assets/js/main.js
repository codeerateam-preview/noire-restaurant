/* =========================================================
   NOIRÉ — Fine Dining
   Behaviour layer.

   Conventions
   - Plain ES5 syntax (var, function expressions) so the file runs
     without a build step on every browser the site supports.
   - One IIFE, no globals: everything below is private to the page.
   - One module per behaviour. Each module starts by looking for the
     markup it owns and returns early when that markup is not present,
     so a section can be removed from the HTML without touching JS.
   - Shared values live in CONFIG instead of being repeated inline.
   - DOM lookups are null-guarded through on() and $().
   ========================================================= */
(function () {
  'use strict';

  /* ---------------------------------------------------------
     Configuration
     --------------------------------------------------------- */
  var CONFIG = {
    headerStuckAt: 40,              // px of scroll before the header turns solid
    revealMargin: '0px 0px -12% 0px',
    revealThreshold: 0.08,
    quoteInterval: 7000,            // ms between automatic quote changes
    bookingWindowDays: 30,          // matches the copy: tables open 30 days ahead
    closedWeekday: 1,               // 1 = Monday (Date#getDay)
    phoneMinDigits: 7,
    phoneMaxDigits: 15,
    nameMinLength: 2,
    notesMaxLength: 240
  };

  var DAY_MS = 86400000;
  var FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input, select, textarea';

  /* ---------------------------------------------------------
     Small helpers
     --------------------------------------------------------- */
  function $(selector, context) {
    return (context || document).querySelector(selector);
  }

  function $$(selector, context) {
    return Array.prototype.slice.call((context || document).querySelectorAll(selector));
  }

  /* addEventListener that tolerates a missing element */
  function on(element, event, handler, options) {
    if (element) element.addEventListener(event, handler, options);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* Reveal every animated block. Used as a safety net: if any module
     throws, the page must never be left with invisible content. */
  function revealEverything() {
    $$('.reveal').forEach(function (element) {
      element.classList.add('is-in');
    });
  }

  /* ---------------------------------------------------------
     Scroll lock shared by the drawer and the lightbox.
     A counter is used so closing one overlay cannot unlock the
     page while another overlay is still open.
     --------------------------------------------------------- */
  var scrollLock = (function () {
    var locks = 0;

    return {
      acquire: function () {
        locks += 1;
        document.body.style.overflow = 'hidden';
      },
      release: function () {
        locks = Math.max(0, locks - 1);
        if (locks === 0) document.body.style.overflow = '';
      }
    };
  })();

  /* ---------------------------------------------------------
     Header state + reading progress
     --------------------------------------------------------- */
  function initScrollChrome() {
    var header = $('#header');
    var bar = $('.progress__bar');
    var ticking = false;

    function update() {
      var scrolled = window.pageYOffset || document.documentElement.scrollTop;

      if (header) header.classList.toggle('is-stuck', scrolled > CONFIG.headerStuckAt);

      if (bar) {
        var scrollable = document.documentElement.scrollHeight - window.innerHeight;
        var ratio = scrollable > 0 ? Math.min(scrolled / scrollable, 1) : 0;
        bar.style.transform = 'scaleX(' + ratio + ')';
      }

      ticking = false;
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    on(window, 'scroll', requestUpdate, { passive: true });
    on(window, 'resize', requestUpdate);
    update();
  }

  /* ---------------------------------------------------------
     Mobile drawer
     --------------------------------------------------------- */
  function initDrawer() {
    var burger = $('.burger');
    var drawer = $('#drawer');
    if (!burger || !drawer) return;

    var isOpen = false;

    function setOpen(open) {
      isOpen = open;
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');

      if (open) {
        scrollLock.acquire();
        drawer.hidden = false;
        window.requestAnimationFrame(function () { drawer.classList.add('is-open'); });
        return;
      }

      drawer.classList.remove('is-open');
      scrollLock.release();
      window.setTimeout(function () {
        if (!isOpen) drawer.hidden = true;
      }, 450);
    }

    on(burger, 'click', function () {
      setOpen(burger.getAttribute('aria-expanded') !== 'true');
    });

    $$('a', drawer).forEach(function (link) {
      on(link, 'click', function () { setOpen(false); });
    });

    on(document, 'keydown', function (event) {
      if (event.key === 'Escape' && isOpen) {
        setOpen(false);
        burger.focus();
      }
    });

    on(window, 'resize', function () {
      if (window.innerWidth > 900 && isOpen) setOpen(false);
    });
  }

  /* ---------------------------------------------------------
     Scroll reveals
     --------------------------------------------------------- */
  function initReveals() {
    var groups = [
      { selector: '.section__head', step: 0 },
      { selector: '.about__copy', step: 0 },
      { selector: '.about__media', step: 0 },
      { selector: '.dish', step: 110 },
      { selector: '.why__card', step: 100 },
      { selector: '.shot', step: 80 },
      { selector: '.menu__media', step: 0 },
      { selector: '.tabs', step: 0 },
      { selector: '.reserve__aside', step: 0 },
      { selector: '.reserve__card', step: 0 },
      { selector: '.contact__card', step: 0 },
      { selector: '.contact__map', step: 0 }
    ];

    var items = [];

    groups.forEach(function (group) {
      $$(group.selector).forEach(function (element, index) {
        if (element.classList.contains('reveal')) return;
        element.classList.add('reveal');
        if (group.step) element.style.setProperty('--delay', (index % 4) * group.step + 'ms');
        items.push(element);
      });
    });

    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      items.forEach(function (element) { element.classList.add('is-in'); });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: CONFIG.revealMargin, threshold: CONFIG.revealThreshold });

    items.forEach(function (element) { observer.observe(element); });
  }

  /* ---------------------------------------------------------
     Active navigation link
     --------------------------------------------------------- */
  function initActiveNav() {
    var links = $$('.nav__link');
    if (!links.length || !('IntersectionObserver' in window)) return;

    var linksBySection = {};

    links.forEach(function (link) {
      var id = link.getAttribute('href').slice(1);
      var section = document.getElementById(id);
      if (section) linksBySection[id] = link;
    });

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (link) { link.classList.remove('is-active'); });
        var active = linksBySection[entry.target.id];
        if (active) active.classList.add('is-active');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });

    Object.keys(linksBySection).forEach(function (id) {
      observer.observe(document.getElementById(id));
    });
  }

  /* ---------------------------------------------------------
     Menu tabs (ARIA tabs pattern)
     --------------------------------------------------------- */
  function initTabs() {
    var tabs = $$('.tab');
    if (!tabs.length) return;

    function activate(tab, moveFocus) {
      tabs.forEach(function (candidate) {
        var panel = document.getElementById(candidate.getAttribute('aria-controls'));
        var selected = candidate === tab;

        candidate.classList.toggle('is-active', selected);
        candidate.setAttribute('aria-selected', selected ? 'true' : 'false');
        candidate.tabIndex = selected ? 0 : -1;

        if (panel) {
          panel.classList.toggle('is-active', selected);
          panel.hidden = !selected;
        }
      });

      if (moveFocus) tab.focus();
    }

    tabs.forEach(function (tab, index) {
      on(tab, 'click', function () { activate(tab, false); });

      on(tab, 'keydown', function (event) {
        var next = null;

        if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
        else if (event.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length];
        else if (event.key === 'Home') next = tabs[0];
        else if (event.key === 'End') next = tabs[tabs.length - 1];

        if (!next) return;
        event.preventDefault();
        activate(next, true);
      });
    });
  }

  /* ---------------------------------------------------------
     Gallery lightbox
     --------------------------------------------------------- */
  function initLightbox() {
    var grid = $('#galleryGrid');
    var box = $('#lightbox');
    if (!grid || !box) return;

    var shots = $$('.shot', grid);
    var image = $('#lbImage');
    var caption = $('#lbCaption');
    var closeButton = $('#lbClose');
    var previousButton = $('#lbPrev');
    var nextButton = $('#lbNext');
    if (!shots.length || !image) return;

    var current = 0;
    var lastFocused = null;

    function show(index) {
      current = (index + shots.length) % shots.length;

      var shot = shots[current];
      var thumbnail = $('img', shot);

      image.src = shot.getAttribute('data-full');
      image.alt = thumbnail ? thumbnail.alt : '';
      if (caption) caption.textContent = shot.getAttribute('data-caption') || '';
    }

    function open(index) {
      lastFocused = document.activeElement;
      show(index);
      box.hidden = false;
      scrollLock.acquire();
      window.requestAnimationFrame(function () { box.classList.add('is-open'); });
      if (closeButton) closeButton.focus();
    }

    function close() {
      box.classList.remove('is-open');
      scrollLock.release();

      window.setTimeout(function () {
        if (box.classList.contains('is-open')) return;
        box.hidden = true;
        image.src = '';
      }, 320);

      if (lastFocused) lastFocused.focus();
    }

    shots.forEach(function (shot, index) {
      on(shot, 'click', function () { open(index); });
    });

    on(closeButton, 'click', close);
    on(previousButton, 'click', function () { show(current - 1); });
    on(nextButton, 'click', function () { show(current + 1); });

    on(box, 'click', function (event) {
      if (event.target === box) close();
    });

    on(document, 'keydown', function (event) {
      if (box.hidden) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        show(current - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        show(current + 1);
      } else if (event.key === 'Tab') {
        trapFocus(event, box);
      }
    });
  }

  /* Keeps keyboard focus inside an open modal element */
  function trapFocus(event, container) {
    var focusable = $$(FOCUSABLE_SELECTOR, container).filter(function (element) {
      return element.offsetParent !== null;
    });
    if (!focusable.length) return;

    var first = focusable[0];
    var last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---------------------------------------------------------
     Guest quote slider
     --------------------------------------------------------- */
  function initQuotes() {
    var wrap = $('#quotes');
    if (!wrap) return;

    var quotes = $$('.quote', wrap);
    if (quotes.length < 2) return;

    var dots = $$('.quotes__dot');
    var arrows = $$('.quotes__arrow');
    var index = 0;
    var timer = null;
    var paused = false;

    function show(next) {
      index = (next + quotes.length) % quotes.length;

      quotes.forEach(function (quote, position) {
        quote.classList.toggle('is-active', position === index);
        quote.setAttribute('aria-hidden', position === index ? 'false' : 'true');
      });

      dots.forEach(function (dot, position) {
        dot.classList.toggle('is-active', position === index);
        dot.setAttribute('aria-selected', position === index ? 'true' : 'false');
      });
    }

    function start() {
      if (prefersReducedMotion() || timer) return;
      timer = window.setInterval(function () {
        if (!paused && !document.hidden) show(index + 1);
      }, CONFIG.quoteInterval);
    }

    dots.forEach(function (dot, position) {
      on(dot, 'click', function () { show(position); });
    });

    arrows.forEach(function (arrow) {
      on(arrow, 'click', function () {
        show(index + parseInt(arrow.getAttribute('data-dir'), 10));
      });
    });

    ['mouseenter', 'focusin'].forEach(function (event) {
      on(wrap, event, function () { paused = true; });
    });

    ['mouseleave', 'focusout'].forEach(function (event) {
      on(wrap, event, function () { paused = false; });
    });

    show(0);
    start();
  }

  /* ---------------------------------------------------------
     Reservation form
     Client-side validation only: the site has no backend, and the
     confirmation panel says so instead of implying a booking.
     --------------------------------------------------------- */
  function initReservationForm() {
    var form = $('#reserveForm');
    if (!form) return;

    var confirmation = $('#formDone');
    var confirmationText = $('#formDoneText');
    var editButton = $('#formReset');
    var status = $('#formStatus');
    var dateInput = $('#date');

    var fields = ['name', 'phone', 'date', 'time', 'guests', 'notes']
      .map(function (id) { return document.getElementById(id); })
      .filter(Boolean);

    var today = startOfToday();
    var latest = new Date(today.getTime() + CONFIG.bookingWindowDays * DAY_MS);

    if (dateInput) {
      dateInput.min = toIsoDate(today);
      dateInput.max = toIsoDate(latest);
    }

    var validators = {
      name: function (value) {
        if (!value.trim()) return 'Please tell us your name.';
        if (value.trim().length < CONFIG.nameMinLength) return 'That name looks too short.';
        return '';
      },
      phone: function (value) {
        var digits = value.replace(/[^\d]/g, '');
        if (!value.trim()) return 'We need a phone number to confirm.';
        if (/[^\d\s+()\-.]/.test(value)) return 'Please use digits, spaces, + and dashes only.';
        if (digits.length < CONFIG.phoneMinDigits || digits.length > CONFIG.phoneMaxDigits) {
          return 'Please enter a valid phone number.';
        }
        return '';
      },
      date: function (value) {
        if (!value) return 'Please choose a date.';

        var chosen = new Date(value + 'T00:00:00');
        if (isNaN(chosen.getTime())) return 'Please choose a valid date.';
        if (chosen < today) return 'That date has already passed.';
        if (chosen > latest) return 'Tables open thirty days ahead. Please pick an earlier date.';
        if (chosen.getDay() === CONFIG.closedWeekday) return 'We are closed on Mondays. Please choose another evening.';
        return '';
      },
      time: function (value) { return value ? '' : 'Please choose a time.'; },
      guests: function (value) { return value ? '' : 'Please tell us how many guests.'; },
      notes: function (value) {
        return value.length > CONFIG.notesMaxLength ? 'Please keep notes under 240 characters.' : '';
      }
    };

    function setFieldError(input, message) {
      var field = input.closest('.field');
      var error = document.getElementById(input.id + '-error');

      if (field) field.classList.toggle('is-invalid', !!message);
      if (error) error.textContent = message || '';
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }

    function validate(input) {
      var validator = validators[input.name];
      if (!validator) return true;

      var message = validator(input.value);
      setFieldError(input, message);
      return !message;
    }

    function buildSummary() {
      var chosenDate = new Date(dateInput.value + 'T00:00:00');
      var notes = document.getElementById('notes').value.trim();

      var lines = [
        '<strong>' + escapeHtml(document.getElementById('name').value.trim()) + '</strong>',
        escapeHtml(chosenDate.toLocaleDateString('en-GB', {
          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        })) + ' at ' + escapeHtml(document.getElementById('time').value),
        escapeHtml(document.getElementById('guests').value) + ' &middot; ' +
          escapeHtml(document.getElementById('phone').value.trim())
      ];

      if (notes) lines.push('<em>' + escapeHtml(notes) + '</em>');
      return lines.join('<br>');
    }

    fields.forEach(function (input) {
      on(input, 'blur', function () { if (input.value) validate(input); });

      on(input, 'input', function () {
        var field = input.closest('.field');
        if (field && field.classList.contains('is-invalid')) validate(input);
      });

      on(input, 'change', function () { validate(input); });
    });

    on(form, 'submit', function (event) {
      event.preventDefault();

      var firstInvalid = null;

      fields.forEach(function (input) {
        if (!validate(input) && !firstInvalid) firstInvalid = input;
      });

      if (firstInvalid) {
        if (status) status.textContent = 'Please check the highlighted fields.';
        firstInvalid.focus();
        return;
      }

      if (status) status.textContent = '';
      if (confirmationText) confirmationText.innerHTML = buildSummary();

      form.hidden = true;
      if (confirmation) {
        confirmation.hidden = false;
        confirmation.focus();
      }
    });

    on(editButton, 'click', function () {
      if (confirmation) confirmation.hidden = true;
      form.hidden = false;

      var name = document.getElementById('name');
      if (name) name.focus();
    });
  }

  function startOfToday() {
    var date = new Date();
    date.setHours(0, 0, 0, 0);
    return date;
  }

  function toIsoDate(date) {
    return date.getFullYear() + '-' +
      String(date.getMonth() + 1).padStart(2, '0') + '-' +
      String(date.getDate()).padStart(2, '0');
  }

  /* ---------------------------------------------------------
     Footer year
     --------------------------------------------------------- */
  function initYear() {
    var year = $('#year');
    if (year) year.textContent = String(new Date().getFullYear());
  }

  /* ---------------------------------------------------------
     Boot
     --------------------------------------------------------- */
  var modules = [
    initScrollChrome,
    initDrawer,
    initReveals,
    initActiveNav,
    initTabs,
    initLightbox,
    initQuotes,
    initReservationForm,
    initYear
  ];

  modules.forEach(function (init) {
    try {
      init();
    } catch (error) {
      revealEverything();
      if (window.console && console.error) console.error('[NOIRE] init failed:', error);
    }
  });

  /* Last-resort safety net: a runtime error elsewhere must never leave
     the page with content stuck at opacity 0. */
  on(window, 'error', revealEverything);
})();
