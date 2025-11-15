const express = require("express");
const path = require("path");
const fs = require("fs").promises;
const { v4: uuidv4 } = require("uuid");
const dotenv = require("dotenv");


// Charger les variables d'environnement
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const OMDB_API_KEY = process.env.OMDB_API_KEY;

// Chemins des fichiers
const DATA_DIR = path.join(__dirname, "data");
const MOVIES_FILE = path.join(DATA_DIR, "movies.json");

// Middleware pour JSON & fichiers statiques
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

/**
 * Lecture des films depuis le fichier JSON.
 */
async function readMovies() {
  try {
    const data = await fs.readFile(MOVIES_FILE, "utf-8");
    return JSON.parse(data).movies || [];
  } catch (err) {
    // Si le fichier n'existe pas encore, on le crée
    if (err.code === "ENOENT") {
      await saveMovies([]);
      return [];
    }
    console.error("Erreur lecture movies.json :", err);
    throw err;
  }
}

/**
 * Sauvegarde des films dans le fichier JSON.
 */
async function saveMovies(movies) {
  const data = { movies };
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(MOVIES_FILE, JSON.stringify(data, null, 2), "utf-8");
}

/**
 * API: GET /api/movies
 * Retourne tous les films.
 */
app.get("/api/movies", async (req, res) => {
  try {
    const movies = await readMovies();
    res.json(movies);
  } catch (err) {
    res.status(500).json({ error: "Erreur serveur lors de la lecture des films." });
  }
});

/**
 * API: POST /api/movies
 * Ajoute un nouveau film.
 */
app.post("/api/movies", async (req, res) => {
  try {
    const { title, director, year, genres, synopsis } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: "Le titre est obligatoire." });
    }

    const movies = await readMovies();
    const newMovie = {
      id: uuidv4(),
      title: title.trim(),
      director: director ? director.trim() : "",
      year: year ? String(year).trim() : "",
      genres: Array.isArray(genres) ? genres : [],
      synopsis: synopsis ? synopsis.trim() : ""
    };

    movies.push(newMovie);
    await saveMovies(movies);
    res.status(201).json(newMovie);
  } catch (err) {
    console.error("Erreur ajout film :", err);
    res.status(500).json({ error: "Erreur serveur lors de l'ajout du film." });
  }
});

/**
 * API: PUT /api/movies/:id
 * Modifie un film existant.
 */
app.put("/api/movies/:id", async (req, res) => {
  try {
    const movieId = req.params.id;
    const { title, director, year, genres, synopsis } = req.body;

    const movies = await readMovies();
    const index = movies.findIndex((m) => m.id === movieId);

    if (index === -1) {
      return res.status(404).json({ error: "Film introuvable." });
    }

    movies[index] = {
      ...movies[index],
      title: title !== undefined ? String(title).trim() : movies[index].title,
      director: director !== undefined ? String(director).trim() : movies[index].director,
      year: year !== undefined ? String(year).trim() : movies[index].year,
      genres: Array.isArray(genres) ? genres : movies[index].genres,
      synopsis: synopsis !== undefined ? String(synopsis).trim() : movies[index].synopsis
    };

    await saveMovies(movies);
    res.json(movies[index]);
  } catch (err) {
    console.error("Erreur modification film :", err);
    res.status(500).json({ error: "Erreur serveur lors de la modification du film." });
  }
});

/**
 * API: DELETE /api/movies/:id
 * Supprime un film.
 */
app.delete("/api/movies/:id", async (req, res) => {
  try {
    const movieId = req.params.id;
    const movies = await readMovies();
    const index = movies.findIndex((m) => m.id === movieId);

    if (index === -1) {
      return res.status(404).json({ error: "Film introuvable." });
    }

    const deleted = movies.splice(index, 1)[0];
    await saveMovies(movies);
    res.json({ success: true, deleted });
  } catch (err) {
    console.error("Erreur suppression film :", err);
    res.status(500).json({ error: "Erreur serveur lors de la suppression du film." });
  }
});

/**
 * API: GET /api/fetch-movie-info?title=XXX
 * Va chercher les infos d'un film sur OMDb.
 */
app.get("/api/fetch-movie-info", async (req, res) => {
  try {
    if (!OMDB_API_KEY) {
      return res.status(500).json({
        error: "OMDB_API_KEY non configurée dans le fichier .env."
      });
    }

    const title = req.query.title;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: "Titre manquant." });
    }

    const url = `https://www.omdbapi.com/?apikey=${OMDB_API_KEY}&t=${encodeURIComponent(
      title.trim()
    )}&plot=full`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.Response === "False") {
      return res.status(404).json({ error: data.Error || "Film non trouvé." });
    }

    // On convertit en format adapté à notre app
    const movieInfo = {
      title: data.Title || "",
      director: data.Director && data.Director !== "N/A" ? data.Director : "",
      year: data.Year && data.Year !== "N/A" ? data.Year : "",
      genres:
        data.Genre && data.Genre !== "N/A"
          ? data.Genre.split(",").map((g) => g.trim())
          : [],
      synopsis: data.Plot && data.Plot !== "N/A" ? data.Plot : ""
    };

    res.json(movieInfo);
  } catch (err) {
    console.error("Erreur OMDb :", err);
    res.status(500).json({ error: "Erreur lors de la récupération des infos du film." });
  }
});

// Démarrage du serveur
app.listen(PORT, () => {
  console.log(`La Cloclotheque est dispo sur http://localhost:${PORT}`);
});
