-- Supabase Database Schema for Auth Application

-- 1. Create roles table
CREATE TABLE IF NOT EXISTS roles (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Insert default roles
INSERT INTO roles (name, description) 
VALUES 
    ('admin', 'Administrator - Full access'), 
    ('viewer', 'Viewer - Can only view and download reports')
ON CONFLICT (name) DO NOTHING;

-- 2. Create users table
CREATE TABLE IF NOT EXISTS users (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    email VARCHAR(255),
    role_id UUID REFERENCES roles(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create index on username for faster auth queries
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- 3. Insert default demo user accounts
-- Admin Account: username = admin, password = admin123
-- Viewer Account: username = viewer, password = viewer123
INSERT INTO users (username, password_hash, email, role_id)
VALUES 
(
    'admin', 
    '$2b$12$cTNGvBQP9Ds4f20us97jYOYf6NE6yMDYkp2AUmiBO6Nvf66JWmGCa', 
    'admin@example.com', 
    (SELECT id FROM roles WHERE name = 'admin' LIMIT 1)
),
(
    'viewer', 
    '$2b$12$cIANNh5R2PidEk9IUSV4K.csUjcMSt0ZRwpBkTYFbGOoutCMFvYHS', 
    'viewer@example.com', 
    (SELECT id FROM roles WHERE name = 'viewer' LIMIT 1)
)
ON CONFLICT (username) DO NOTHING;

CREATE TABLE membres (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nom VARCHAR(255) NOT NULL,
    prenom VARCHAR(255) NOT NULL,
    niveau_etude VARCHAR(100) NOT NULL, -- Ex: Licence, Master, Doctorat, etc.
    statut VARCHAR(50) DEFAULT 'actif', -- actif, inactif, suspendu
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Table des cotisations
CREATE TABLE cotisations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    membre_id UUID REFERENCES membres(id) ON DELETE CASCADE,
    montant DECIMAL(10, 2) NOT NULL,
    date_paiement TIMESTAMP DEFAULT NOW(),
    periode VARCHAR(20) NOT NULL, -- 'semaine', 'mois', 'semestre', 'annee'
    annee INTEGER NOT NULL,
    semestre INTEGER, -- 1 ou 2 (pour semestre)
    mois INTEGER, -- 1-12 (pour mensuel)
    semaine INTEGER, -- 1-52 (pour hebdomadaire)
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE depenses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nom_evenement VARCHAR(255) NOT NULL,
    type_evenement VARCHAR(100) NOT NULL, -- 'reunion', 'formation', 'soiree', 'voyage', 'autre'
    date_evenement DATE NOT NULL,
    description TEXT,
    montant_total DECIMAL(10, 2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- ============ TABLE DES ITEMS ACHETES ============
CREATE TABLE depenses_items (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    depense_id UUID REFERENCES depenses(id) ON DELETE CASCADE,
    nom_item VARCHAR(255) NOT NULL,
    quantite INTEGER NOT NULL DEFAULT 1,
    prix_unitaire DECIMAL(10, 2) NOT NULL,
    prix_total DECIMAL(10, 2) NOT NULL,
    acheteur_id UUID REFERENCES membres(id),
    acheteur_nom VARCHAR(255), -- Pour garder une trace même si le membre est supprimé
    date_achat DATE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);
CREATE TABLE revenus (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    montant DECIMAL(10, 2) NOT NULL,
    date_revenu TIMESTAMP DEFAULT NOW(),
    source VARCHAR(255) NOT NULL, -- 'cotisation', 'don', 'sponsoring', 'vente', 'evenement', 'autre'
    type VARCHAR(100) NOT NULL, -- 'mensuel', 'trimestriel', 'annuel', 'ponctuel'
    provenance VARCHAR(255), -- D'où vient le revenu (nom de la personne, organisation, etc.)
    mode_paiement VARCHAR(50), -- 'especes', 'carte', 'virement', 'mobile', 'cheque'
    moyen VARCHAR(100), -- Moyen de paiement détaillé (Orange Money, Wave, etc.)
    motif VARCHAR(255), -- Pourquoi ce revenu (ex: "Cotisation semestrielle", "Don de M. X", etc.)
    description TEXT,
    reference VARCHAR(100),
    reçu_par UUID REFERENCES membres(id), -- Qui a reçu l'argent
    reçu_par_nom VARCHAR(255), -- Nom de la personne qui a reçu
    date_reception TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
CREATE TABLE storage (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nom_element VARCHAR(255) NOT NULL,
    type_element VARCHAR(100) NOT NULL, -- 'mobilier', 'electronique', 'vaisselle', 'decoration', 'materiel', 'autre'
    categorie VARCHAR(100),
    quantite INTEGER NOT NULL DEFAULT 0,
    quantite_disponible INTEGER NOT NULL DEFAULT 0,
    quantite_utilisee INTEGER DEFAULT 0,
    photo_url TEXT, -- URL de la photo (stockée dans Supabase Storage)
    photo_data TEXT, -- Base64 pour les petites images
    date_acquisition DATE NOT NULL,
    evenement_origine VARCHAR(255), -- L'événement d'où vient l'élément
    depense_id UUID REFERENCES depenses(id), -- Lien avec la dépense si acheté
    membre_id UUID REFERENCES membres(id), -- Qui possède/l'a apporté
    membre_nom VARCHAR(255), -- Nom de la personne
    emplacement VARCHAR(255), -- Où est stocké
    etat VARCHAR(50) DEFAULT 'neuf', -- 'neuf', 'bon', 'usage', 'abime', 'reparer'
    valeur_estimee DECIMAL(10, 2),
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);