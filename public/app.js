// Genres suggérés pour la famille (tu peux modifier cette liste)
const AVAILABLE_GENRES = [
  "Action",
  "Aventure",
  "Animation",
  "Comédie",
  "Drame",
  "Famille",
  "Fantastique",
  "Science-fiction",
  "Thriller",
  "Horreur",
  "Romance",
  "Documentaire",
  "Autre"
];

let movies = [];
let sortField = "title";
let sortAscending = true;
let currentFilterGenre = "";

// Sélecteurs DOM
const movieForm = document.getElementById("movie-form");
const movieIdInput = document.getElementById("movie-id");
const titleInput = document.getElementById("title");
const directorInput = document.getElementById("director");
const yearInput = document.getElementById("year");
const synopsisInput = document.getElementById("synopsis");
const btnFetchInfo = document.getElementById("btn-fetch-info");
const btnCancelEdit = document.getElementById("btn-cancel-edit");
const formTitle = document.getElementById("form-title");

const genresContainer = document.getElementById("genres-container");
const filterGenreSelect = document.getElementById("filter-genre");

const searchInput = document.getElementById("search");
const sortFieldSelect = document.getElementById("sort-field");
const sortOrderToggle = document.getElementById("sort-order-toggle");

const moviesList = document.getElementById("movies-list");
const emptyMessage = document.getElementById("empty-message");

// Initialisation
document.addEventListener("DOMContentLoaded", () => {
  renderGenresCheckboxes();
  renderFilterGenreOptions();
  loadMovies();
  setupEventListeners();
});

/**
 * Crée les cases à cocher pour les genres.
 */
function renderGenresCheckboxes() {
  genresContainer.innerHTML = "";
  AVAILABLE_GENRES.forEach((genre) => {
    const label = document.createElement("label");
    label.className = "genre-pill";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = genre;

    const span = document.createElement("span");
    span.textContent = genre;

    label.appendChild(checkbox);
    label.appendChild(span);
    genresContainer.appendChild(label);
  });
}

/**
 * Crée les options pour filtrer par genre.
 */
function renderFilterGenreOptions() {
  // On garde l'option "Tous" déjà dans le HTML
  AVAILABLE_GENRES.forEach((genre) => {
    const option = document.createElement("option");
    option.value = genre;
    option.textContent = genre;
    filterGenreSelect.appendChild(option);
  });
}

/**
 * Récupère les genres sélectionnés dans le formulaire.
 */
function getSelectedGenresFromForm() {
  const checked = genresContainer.querySelectorAll("input[type=checkbox]:checked");
  return Array.from(checked).map((c) => c.value);
}

/**
 * Coche les cases des genres pour un film en cours d'édition.
 */
function setSelectedGenresInForm(genres) {
  const checkboxes = genresContainer.querySelectorAll("input[type=checkbox]");
  checkboxes.forEach((cb) => {
    cb.checked = genres.includes(cb.value);
  });
}

/**
 * Réinitialise le formulaire en mode "ajout".
 */
function resetForm() {
  movieIdInput.value = "";
  movieForm.reset();
  setSelectedGenresInForm([]);
  formTitle.textContent = "Ajouter un film";
  btnCancelEdit.style.display = "none";
}

/**
 * Passe en mode édition pour un film donné.
 */
function startEditMovie(movie) {
  movieIdInput.value = movie.id;
  titleInput.value = movie.title;
  directorInput.value = movie.director || "";
  yearInput.value = movie.year || "";
  synopsisInput.value = movie.synopsis || "";
  setSelectedGenresInForm(movie.genres || []);

  formTitle.textContent = "Modifier le film";
  btnCancelEdit.style.display = "inline-flex";
}

/**
 * Charge les films depuis le serveur.
 */
async function loadMovies() {
  try {
    const res = await fetch("/api/movies");
    if (!res.ok) throw new Error("Erreur réseau");
    movies = await res.json();
    renderMovies();
  } catch (err) {
    console.error("Erreur chargement films :", err);
  }
}

/**
 * Sauvegarde (ajout ou modification) d'un film via l'API.
 */
async function saveMovie(evt) {
  evt.preventDefault();

  const id = movieIdInput.value || null;
  const movieData = {
    title: titleInput.value.trim(),
    director: directorInput.value.trim(),
    year: yearInput.value ? String(yearInput.value).trim() : "",
    genres: getSelectedGenresFromForm(),
    synopsis: synopsisInput.value.trim()
  };

  if (!movieData.title) {
    alert("Le titre est obligatoire.");
    return;
  }

  try {
    let res;
    if (id) {
      // Modification
      res = await fetch(`/api/movies/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(movieData)
      });
    } else {
      // Ajout
      res = await fetch("/api/movies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(movieData)
      });
    }

    if (!res.ok) {
      const errorData = await res.json();
      throw new Error(errorData.error || "Erreur serveur.");
    }

    const savedMovie = await res.json();

    if (id) {
      // Mettre à jour dans la liste locale
      const index = movies.findIndex((m) => m.id === id);
      if (index !== -1) movies[index] = savedMovie;
    } else {
      // Ajouter à la liste locale
      movies.push(savedMovie);
    }

    resetForm();
    renderMovies();
  } catch (err) {
    console.error("Erreur sauvegarde film :", err);
    alert("Erreur lors de l'enregistrement du film.");
  }
}

/**
 * Supprime un film via l'API.
 */
async function deleteMovie(id) {
  if (!confirm("Supprimer ce film ?")) return;

  try {
    const res = await fetch(`/api/movies/${id}`, {
      method: "DELETE"
    });
    if (!res.ok) {
      const errorData = await res.json();
      throw new Error(errorData.error || "Erreur serveur.");
    }
    movies = movies.filter((m) => m.id !== id);
    renderMovies();
  } catch (err) {
    console.error("Erreur suppression film :", err);
    alert("Erreur lors de la suppression du film.");
  }
}

/**
 * Récupère les infos d'un film depuis OMDb en fonction du titre.
 */
async function fetchMovieInfo() {
  const title = titleInput.value.trim();
  if (!title) {
    alert("Merci d'indiquer un titre avant de rechercher.");
    return;
  }

  btnFetchInfo.disabled = true;
  btnFetchInfo.textContent = "Recherche...";

  try {
    const res = await fetch(`/api/fetch-movie-info?title=${encodeURIComponent(title)}`);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Erreur serveur.");
    }

    // On met à jour les champs seulement si non remplis
    if (!directorInput.value && data.director) {
      directorInput.value = data.director;
    }
    if (!yearInput.value && data.year) {
      yearInput.value = data.year;
    }
    if (!synopsisInput.value && data.synopsis) {
      synopsisInput.value = data.synopsis;
    }
    if (data.genres && data.genres.length > 0) {
      setSelectedGenresInForm(data.genres);
    }
  } catch (err) {
    console.error("Erreur fetch info OMDb :", err);
    alert(err.message || "Film non trouvé.");
  } finally {
    btnFetchInfo.disabled = false;
    btnFetchInfo.textContent = "Rechercher les infos";
  }
}

/**
 * Applique la recherche et le filtrage aux films.
 */
function getFilteredAndSortedMovies() {
  const search = searchInput.value.toLowerCase().trim();

  let filtered = movies.filter((movie) => {
    const matchesSearch =
      !search ||
      (movie.title && movie.title.toLowerCase().includes(search)) ||
      (movie.director && movie.director.toLowerCase().includes(search)) ||
      (movie.synopsis && movie.synopsis.toLowerCase().includes(search));

    const matchesGenre =
      !currentFilterGenre ||
      (movie.genres && movie.genres.includes(currentFilterGenre));

    return matchesSearch && matchesGenre;
  });

  filtered.sort((a, b) => {
    const field = sortField;

    let valA = (a[field] || "").toString().toLowerCase();
    let valB = (b[field] || "").toString().toLowerCase();

    // Année triée numériquement si possible
    if (field === "year") {
      const numA = parseInt(a.year || "0", 10);
      const numB = parseInt(b.year || "0", 10);
      if (!isNaN(numA) && !isNaN(numB)) {
        return sortAscending ? numA - numB : numB - numA;
      }
    }

    if (valA < valB) return sortAscending ? -1 : 1;
    if (valA > valB) return sortAscending ? 1 : -1;
    return 0;
  });

  return filtered;
}

/**
 * Affiche la liste des films.
 */
function renderMovies() {
  const list = getFilteredAndSortedMovies();

  moviesList.innerHTML = "";
  if (list.length === 0) {
    emptyMessage.style.display = "block";
    return;
  } else {
    emptyMessage.style.display = "none";
  }

  list.forEach((movie) => {
    const card = document.createElement("div");
    card.className = "movie-card";

    const main = document.createElement("div");
    main.className = "movie-main";

    const titleEl = document.createElement("div");
    titleEl.className = "movie-title";
    titleEl.textContent = movie.title || "(Sans titre)";

    const meta = document.createElement("div");
    meta.className = "movie-meta";
    const director = movie.director ? ` • Réalisateur : ${movie.director}` : "";
    const year = movie.year ? ` (${movie.year})` : "";
    meta.textContent = `${director}${year}` || "";

    const genresRow = document.createElement("div");
    genresRow.className = "movie-genres";
    (movie.genres || []).forEach((g) => {
      const chip = document.createElement("span");
      chip.className = "movie-genre-chip";
      chip.textContent = g;
      genresRow.appendChild(chip);
    });

    const synopsis = document.createElement("div");
    synopsis.className = "movie-synopsis";
    synopsis.textContent = movie.synopsis || "";

    main.appendChild(titleEl);
    if (meta.textContent) main.appendChild(meta);
    if (genresRow.childNodes.length > 0) main.appendChild(genresRow);
    if (synopsis.textContent) main.appendChild(synopsis);

    const actions = document.createElement("div");
    actions.className = "movie-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "secondary";
    editBtn.textContent = "Modifier";
    editBtn.addEventListener("click", () => startEditMovie(movie));

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "danger";
    deleteBtn.textContent = "Supprimer";
    deleteBtn.addEventListener("click", () => deleteMovie(movie.id));

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);

    card.appendChild(main);
    card.appendChild(actions);
    moviesList.appendChild(card);
  });
}

/**
 * Met à jour l'icône du bouton de tri ↑ / ↓
 */
function updateSortOrderIcon() {
  sortOrderToggle.textContent = sortAscending ? "↑" : "↓";
}

/**
 * Mise en place des évènements.
 */
function setupEventListeners() {
  movieForm.addEventListener("submit", saveMovie);

  btnFetchInfo.addEventListener("click", fetchMovieInfo);

  btnCancelEdit.addEventListener("click", () => {
    resetForm();
  });

  searchInput.addEventListener("input", () => {
    renderMovies();
  });

  sortFieldSelect.addEventListener("change", () => {
    sortField = sortFieldSelect.value;
    renderMovies();
  });

  sortOrderToggle.addEventListener("click", () => {
    sortAscending = !sortAscending;
    updateSortOrderIcon();
    renderMovies();
  });

  filterGenreSelect.addEventListener("change", () => {
    currentFilterGenre = filterGenreSelect.value;
    renderMovies();
  });

  updateSortOrderIcon();
}
