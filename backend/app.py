import os
import sys
import traceback

# Force UTF-8 output on Windows to avoid charmap encoding errors
if sys.stdout.encoding != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if sys.stderr.encoding != 'utf-8':
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity, get_jwt
from supabase import create_client, Client
import bcrypt
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

# Configuration CORS pour accepter les requêtes de Vercel
CORS(app, resources={
    r"/api/*": {
        "origins": [
            "http://localhost:3000",
            "http://localhost:3001",
            "http://localhost:5173",
            "https://*.vercel.app",
            "https://*.onrender.com"
        ]
    }
})

# Configuration JWT
app.config['JWT_SECRET_KEY'] = os.getenv('JWT_SECRET_KEY', 'your-secret-key-change-this-in-production')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=1)
jwt = JWTManager(app)

# Configuration Supabase
SUPABASE_URL = os.getenv('SUPABASE_URL')
SUPABASE_KEY = os.getenv('SUPABASE_KEY')

if not SUPABASE_URL or not SUPABASE_KEY:
    print("[WARNING] SUPABASE_URL or SUPABASE_KEY not set in environment variables!")
    print("Please create a .env file with your Supabase credentials.")
    SUPABASE_URL = SUPABASE_URL or "https://your-project.supabase.co"
    SUPABASE_KEY = SUPABASE_KEY or "your-anon-key"

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Helper functions
def hash_password(password):
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def check_password(password, hashed):
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def compute_payment_status(cotisations, annee):
    """
    Given a list of cotisation records for a member in a given year,
    compute a summary status dict.
    """
    total_paid = 0.0
    semestres_paid = set()
    semaines_paid = set()
    annee_paid = False

    for c in cotisations:
        if c.get('annee') != annee:
            continue
        montant = float(c.get('montant', 0))
        total_paid += montant
        periode = c.get('periode', '')
        if periode == 'annee':
            annee_paid = True
        elif periode == 'semestre' and c.get('semestre'):
            semestres_paid.add(c['semestre'])
        elif periode == 'semaine' and c.get('semaine'):
            semaines_paid.add(c['semaine'])

    # Determine overall status label
    if annee_paid:
        status = 'annee'
    elif 1 in semestres_paid and 2 in semestres_paid:
        status = 'annee_via_semestres'
    elif semestres_paid:
        status = 'partiel_semestre'
    elif semaines_paid:
        status = 'partiel_semaine'
    else:
        status = 'non_paye'

    return {
        'status': status,
        'total_paid': round(total_paid, 2),
        'semestres_payes': sorted(list(semestres_paid)),
        'semaines_payees': sorted(list(semaines_paid)),
        'annee_payee': annee_paid,
    }


# ─── AUTH ROUTES ─────────────────────────────────────────────────────────────

@app.route('/api/auth/register', methods=['POST'])
def register():
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        email = data.get('email')
        role_name = data.get('role', 'viewer')

        existing_user = supabase.table('users').select('*').eq('username', username).execute()
        if existing_user.data:
            return jsonify({'error': 'Username already exists'}), 400

        role = supabase.table('roles').select('id').eq('name', role_name).execute()
        if not role.data:
            return jsonify({'error': 'Invalid role'}), 400

        role_id = role.data[0]['id']
        hashed_password = hash_password(password)

        user_data = {
            'username': username,
            'password_hash': hashed_password,
            'email': email,
            'role_id': role_id
        }

        result = supabase.table('users').insert(user_data).execute()

        return jsonify({
            'message': 'User created successfully',
            'user': {
                'id': result.data[0]['id'],
                'username': result.data[0]['username'],
                'email': result.data[0]['email'],
                'role': role_name
            }
        }), 201

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/auth/login', methods=['POST'])
def login():
    try:
        data = request.get_json() or {}
        username = str(data.get('username') or '').strip()
        password = str(data.get('password') or '').strip()

        print(f"[LOGIN] Attempt for username: '{username}'")

        if not username or not password:
            return jsonify({'error': 'Username and password are required'}), 400

        user = supabase.table('users').select('*, roles(name)').ilike('username', username).execute()

        if not user.data:
            print(f"[LOGIN] User '{username}' not found")
            return jsonify({'error': 'Invalid credentials'}), 401

        user_data = user.data[0]

        if not check_password(password, user_data['password_hash']):
            print(f"[LOGIN] Wrong password for '{username}'")
            return jsonify({'error': 'Invalid credentials'}), 401

        print(f"[LOGIN] Success for '{username}' ({user_data['roles']['name']})")

        access_token = create_access_token(
            identity=user_data['id'],
            additional_claims={
                'username': user_data['username'],
                'role': user_data['roles']['name']
            }
        )

        return jsonify({
            'access_token': access_token,
            'user': {
                'id': user_data['id'],
                'username': user_data['username'],
                'email': user_data.get('email', ''),
                'role': user_data['roles']['name']
            }
        }), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ─── MEMBRES ROUTES ───────────────────────────────────────────────────────────

@app.route('/api/membres', methods=['GET'])
def get_membres():
    """List all members with their payment status for a given year. Public endpoint."""
    try:
        annee = request.args.get('annee', type=int) or 2026

        membres_res = supabase.table('membres').select('*').order('nom').execute()
        membres = membres_res.data

        # Fetch all cotisations for the requested year
        cotis_res = supabase.table('cotisations').select('*').eq('annee', annee).execute()
        all_cotisations = cotis_res.data

        # Group cotisations by membre_id
        cotis_by_membre = {}
        for c in all_cotisations:
            mid = c['membre_id']
            cotis_by_membre.setdefault(mid, []).append(c)

        # Attach payment status to each member
        for m in membres:
            mid = m['id']
            cotis = cotis_by_membre.get(mid, [])
            m['paiement'] = compute_payment_status(cotis, annee)

        return jsonify({'membres': membres, 'annee': annee}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/membres', methods=['POST'])
@jwt_required()
def create_membre():
    """Create a new member."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        data = request.get_json()
        nom = data.get('nom', '').strip()
        prenom = data.get('prenom', '').strip()
        niveau_etude = data.get('niveau_etude', '').strip()
        statut = data.get('statut', 'actif')

        if not nom or not prenom or not niveau_etude:
            return jsonify({'error': 'nom, prenom, and niveau_etude are required'}), 400

        result = supabase.table('membres').insert({
            'nom': nom,
            'prenom': prenom,
            'niveau_etude': niveau_etude,
            'statut': statut
        }).execute()

        return jsonify({'membre': result.data[0]}), 201

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/membres/<membre_id>', methods=['PUT'])
@jwt_required()
def update_membre(membre_id):
    """Update an existing member."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        data = request.get_json()
        update_data = {}
        for field in ['nom', 'prenom', 'niveau_etude', 'statut']:
            if field in data:
                update_data[field] = data[field]

        if not update_data:
            return jsonify({'error': 'No fields to update'}), 400

        result = supabase.table('membres').update(update_data).eq('id', membre_id).execute()
        if not result.data:
            return jsonify({'error': 'Member not found'}), 404

        return jsonify({'membre': result.data[0]}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/membres/<membre_id>', methods=['DELETE'])
@jwt_required()
def delete_membre(membre_id):
    """Delete a member."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        supabase.table('membres').delete().eq('id', membre_id).execute()
        return jsonify({'message': 'Member deleted successfully'}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ─── COTISATIONS ROUTES ───────────────────────────────────────────────────────

@app.route('/api/cotisations', methods=['GET'])
def get_cotisations():
    """Get cotisations, optionally filtered by membre_id and/or annee. Public endpoint."""
    try:
        membre_id = request.args.get('membre_id')
        annee = request.args.get('annee', type=int)

        query = supabase.table('cotisations').select('*').order('date_paiement', desc=True)

        if membre_id:
            query = query.eq('membre_id', membre_id)
        if annee:
            query = query.eq('annee', annee)

        result = query.execute()
        return jsonify({'cotisations': result.data}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/cotisations', methods=['POST'])
@jwt_required()
def create_cotisation():
    """Record a new cotisation payment.
    
    Supported periods and expected amounts:
      - 'semaine': 1 TND  (field: semaine = 1..52)
      - 'semestre': 10 TND (field: semestre = 1 or 2)
      - 'annee': 20 TND
    """
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        data = request.get_json()
        membre_id = data.get('membre_id')
        periode = data.get('periode')  # 'semaine', 'semestre', 'annee'
        annee = data.get('annee')
        montant = data.get('montant')

        if not membre_id or not periode or not annee or montant is None:
            return jsonify({'error': 'membre_id, periode, annee, and montant are required'}), 400

        if periode not in ('semaine', 'semestre', 'annee'):
            return jsonify({'error': 'periode must be semaine, semestre, or annee'}), 400

        cot_data = {
            'membre_id': membre_id,
            'montant': float(montant),
            'periode': periode,
            'annee': int(annee),
        }

        if periode == 'semaine':
            semaine = data.get('semaine')
            if not semaine:
                return jsonify({'error': 'semaine (1-52) is required for weekly period'}), 400
            cot_data['semaine'] = int(semaine)
        elif periode == 'semestre':
            semestre = data.get('semestre')
            if not semestre or int(semestre) not in (1, 2):
                return jsonify({'error': 'semestre (1 or 2) is required for semester period'}), 400
            cot_data['semestre'] = int(semestre)

        result = supabase.table('cotisations').insert(cot_data).execute()
        cotisation = result.data[0]

        # Sync with revenus table automatically by default
        try:
          # Fetch member details for provenance name
          membre_res = supabase.table('membres').select('nom, prenom').eq('id', membre_id).execute()
          membre_name = "Membre Inconnu"
          if membre_res.data:
              m = membre_res.data[0]
              membre_name = f"{m.get('prenom', '')} {m.get('nom', '')}".strip()

          type_map = {'annee': 'annuel', 'semestre': 'semestriel', 'semaine': 'hebdomadaire'}
          type_val = type_map.get(periode, 'ponctuel')
          ref_val = f"COT-{cotisation['id'][:8]}"
          admin_name = claims.get('username', 'Admin')

          supabase.table('revenus').insert({
              'montant': float(montant),
              'source': 'cotisation',
              'type': type_val,
              'provenance': membre_name,
              'mode_paiement': data.get('mode_paiement', 'especes'),
              'moyen': 'Cotisation membre',
              'motif': f"Cotisation ({periode} {annee})",
              'description': f"Cotisation membre automatique pour {membre_name}",
              'reference': ref_val,
              'reçu_par_nom': admin_name
          }).execute()
        except Exception as rev_err:
          print(f"[WARNING] Automatic revenue creation for cotisation failed: {rev_err}")

        return jsonify({'cotisation': cotisation}), 201

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/cotisations/<cot_id>', methods=['DELETE'])
@jwt_required()
def delete_cotisation(cot_id):
    """Delete a cotisation record."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        # Clean up corresponding revenue entry if exists
        ref_val = f"COT-{cot_id[:8]}"
        try:
            supabase.table('revenus').delete().eq('reference', ref_val).execute()
        except Exception as rev_err:
            print(f"[WARNING] Clean up revenue for cotisation failed: {rev_err}")

        supabase.table('cotisations').delete().eq('id', cot_id).execute()
        return jsonify({'message': 'Cotisation deleted successfully'}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ─── DEPENSES ROUTES ──────────────────────────────────────────────────────────

def update_depense_montant_total(depense_id):
    """Recalculate and update total amount of a depense based on its items."""
    try:
        items_res = supabase.table('depenses_items').select('prix_total').eq('depense_id', depense_id).execute()
        total = sum(float(item.get('prix_total', 0)) for item in (items_res.data or []))
        supabase.table('depenses').update({'montant_total': round(total, 2)}).eq('id', depense_id).execute()
        return round(total, 2)
    except Exception as e:
        print(f"[ERROR] Failed updating montant_total for depense {depense_id}: {e}")
        return 0.0


@app.route('/api/depenses', methods=['GET'])
def get_depenses():
    """Fetch all expenses with their items. Public endpoint."""
    try:
        type_evenement = request.args.get('type_evenement')
        
        query = supabase.table('depenses').select('*').order('date_evenement', desc=True)
        if type_evenement and type_evenement != 'all':
            query = query.eq('type_evenement', type_evenement)
            
        depenses_res = query.execute()
        depenses = depenses_res.data or []

        # Fetch all items
        items_res = supabase.table('depenses_items').select('*').order('date_achat', desc=True).execute()
        all_items = items_res.data or []

        items_by_depense = {}
        for item in all_items:
            did = item['depense_id']
            items_by_depense.setdefault(did, []).append(item)

        for d in depenses:
            did = d['id']
            d['items'] = items_by_depense.get(did, [])

        return jsonify({'depenses': depenses}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/depenses', methods=['POST'])
@jwt_required()
def create_depense():
    """Create a new expense event."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        data = request.get_json() or {}
        nom_evenement = data.get('nom_evenement', '').strip()
        type_evenement = data.get('type_evenement', '').strip()
        date_evenement = data.get('date_evenement', '').strip()
        description = data.get('description', '').strip()

        if not nom_evenement or not type_evenement or not date_evenement:
            return jsonify({'error': 'nom_evenement, type_evenement, and date_evenement are required'}), 400

        result = supabase.table('depenses').insert({
            'nom_evenement': nom_evenement,
            'type_evenement': type_evenement,
            'date_evenement': date_evenement,
            'description': description,
            'montant_total': 0.0
        }).execute()

        depense = result.data[0]

        # If items are provided in initial payload
        items = data.get('items', [])
        if items and isinstance(items, list):
            for item in items:
                nom_item = item.get('nom_item', '').strip()
                quantite = int(item.get('quantite', 1))
                prix_unitaire = float(item.get('prix_unitaire', 0))
                prix_total = quantite * prix_unitaire
                acheteur_id = item.get('acheteur_id')
                acheteur_nom = item.get('acheteur_nom', '').strip()
                date_achat = item.get('date_achat', date_evenement)
                item_desc = item.get('description', '').strip()

                if nom_item:
                    supabase.table('depenses_items').insert({
                        'depense_id': depense['id'],
                        'nom_item': nom_item,
                        'quantite': quantite,
                        'prix_unitaire': prix_unitaire,
                        'prix_total': prix_total,
                        'acheteur_id': acheteur_id if acheteur_id else None,
                        'acheteur_nom': acheteur_nom,
                        'date_achat': date_achat,
                        'description': item_desc
                    }).execute()
            
            update_depense_montant_total(depense['id'])
            # Refresh depense object
            refreshed = supabase.table('depenses').select('*').eq('id', depense['id']).execute()
            if refreshed.data:
                depense = refreshed.data[0]

        return jsonify({'depense': depense}), 201

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/depenses/<depense_id>', methods=['PUT'])
@jwt_required()
def update_depense(depense_id):
    """Update an existing expense event."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        data = request.get_json() or {}
        update_data = {}
        for field in ['nom_evenement', 'type_evenement', 'date_evenement', 'description']:
            if field in data:
                update_data[field] = data[field]

        if not update_data:
            return jsonify({'error': 'No fields to update'}), 400

        result = supabase.table('depenses').update(update_data).eq('id', depense_id).execute()
        if not result.data:
            return jsonify({'error': 'Expense not found'}), 404

        return jsonify({'depense': result.data[0]}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/depenses/<depense_id>', methods=['DELETE'])
@jwt_required()
def delete_depense(depense_id):
    """Delete an expense event."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        supabase.table('depenses').delete().eq('id', depense_id).execute()
        return jsonify({'message': 'Expense deleted successfully'}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ─── DEPENSES ITEMS ROUTES ───────────────────────────────────────────────────

@app.route('/api/depenses/<depense_id>/items', methods=['POST'])
@jwt_required()
def add_depense_item(depense_id):
    """Add a new item to an expense event."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        data = request.get_json() or {}
        nom_item = data.get('nom_item', '').strip()
        quantite = int(data.get('quantite', 1))
        prix_unitaire = float(data.get('prix_unitaire', 0))
        prix_total = round(quantite * prix_unitaire, 2)
        acheteur_id = data.get('acheteur_id')
        acheteur_nom = data.get('acheteur_nom', '').strip()
        date_achat = data.get('date_achat', '').strip()
        description = data.get('description', '').strip()

        if not nom_item or quantite <= 0 or prix_unitaire < 0 or not date_achat:
            return jsonify({'error': 'nom_item, quantite (>0), prix_unitaire (>=0), and date_achat are required'}), 400

        item_data = {
            'depense_id': depense_id,
            'nom_item': nom_item,
            'quantite': quantite,
            'prix_unitaire': prix_unitaire,
            'prix_total': prix_total,
            'acheteur_id': acheteur_id if acheteur_id else None,
            'acheteur_nom': acheteur_nom,
            'date_achat': date_achat,
            'description': description
        }

        result = supabase.table('depenses_items').insert(item_data).execute()
        update_depense_montant_total(depense_id)

        return jsonify({'item': result.data[0]}), 201

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/depenses/items/<item_id>', methods=['PUT'])
@jwt_required()
def update_depense_item(item_id):
    """Update an item of an expense event."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        # Fetch existing item to get depense_id
        existing = supabase.table('depenses_items').select('*').eq('id', item_id).execute()
        if not existing.data:
            return jsonify({'error': 'Item not found'}), 404

        cur_item = existing.data[0]
        depense_id = cur_item['depense_id']

        data = request.get_json() or {}
        update_data = {}
        for field in ['nom_item', 'quantite', 'prix_unitaire', 'acheteur_id', 'acheteur_nom', 'date_achat', 'description']:
            if field in data:
                update_data[field] = data[field]

        # Calculate new prix_total if quantite or prix_unitaire changed
        quantite = int(update_data.get('quantite', cur_item['quantite']))
        prix_unitaire = float(update_data.get('prix_unitaire', cur_item['prix_unitaire']))
        update_data['prix_total'] = round(quantite * prix_unitaire, 2)

        result = supabase.table('depenses_items').update(update_data).eq('id', item_id).execute()
        update_depense_montant_total(depense_id)

        return jsonify({'item': result.data[0]}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/depenses/items/<item_id>', methods=['DELETE'])
@jwt_required()
def delete_depense_item(item_id):
    """Delete an item from an expense event."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        existing = supabase.table('depenses_items').select('depense_id').eq('id', item_id).execute()
        if not existing.data:
            return jsonify({'error': 'Item not found'}), 404

        depense_id = existing.data[0]['depense_id']
        supabase.table('depenses_items').delete().eq('id', item_id).execute()
        update_depense_montant_total(depense_id)

        return jsonify({'message': 'Item deleted successfully'}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ─── REVENUS ROUTES ───────────────────────────────────────────────────────────

@app.route('/api/revenus', methods=['GET'])
def get_revenus():
    """Fetch all revenues with optional source and type filters. Public endpoint."""
    try:
        source = request.args.get('source')
        type_rev = request.args.get('type')

        # 1. Fetch existing revenues
        revenus_res = supabase.table('revenus').select('*').order('date_revenu', desc=True).execute()
        existing_revenus = revenus_res.data or []

        # Track existing references to avoid duplication
        existing_refs = {r.get('reference') for r in existing_revenus if r.get('reference')}

        # 2. Sync any cotisations that are not yet in revenus
        try:
            cotis_res = supabase.table('cotisations').select('*, membres(nom, prenom)').execute()
            cotisations = cotis_res.data or []
            
            new_revenus_to_insert = []
            for c in cotisations:
                ref_val = f"COT-{c['id'][:8]}"
                if ref_val not in existing_refs:
                    m = c.get('membres') or {}
                    m_name = f"{m.get('prenom', '')} {m.get('nom', '')}".strip() or "Membre"
                    
                    periode = c.get('periode', 'annee')
                    annee = c.get('annee', 2026)
                    type_map = {'annee': 'annuel', 'semestre': 'semestriel', 'semaine': 'hebdomadaire'}
                    type_val = type_map.get(periode, 'ponctuel')
                    
                    rev_obj = {
                        'montant': float(c.get('montant', 0)),
                        'source': 'cotisation',
                        'type': type_val,
                        'provenance': m_name,
                        'mode_paiement': 'especes',
                        'moyen': 'Cotisation membre',
                        'motif': f"Cotisation ({periode} {annee})",
                        'description': f"Cotisation membre pour {m_name}",
                        'reference': ref_val,
                        'date_revenu': c.get('date_paiement') or c.get('created_at')
                    }
                    new_revenus_to_insert.append(rev_obj)

            if new_revenus_to_insert:
                inserted = supabase.table('revenus').insert(new_revenus_to_insert).execute()
                if inserted.data:
                    existing_revenus.extend(inserted.data)
                    existing_revenus.sort(key=lambda x: str(x.get('date_revenu') or ''), reverse=True)

        except Exception as sync_err:
            print(f"[WARNING] Cotisations sync to revenus failed: {sync_err}")

        # Filter by source and type if requested
        filtered = existing_revenus
        if source and source != 'all':
            filtered = [r for r in filtered if r.get('source') == source]
        if type_rev and type_rev != 'all':
            filtered = [r for r in filtered if r.get('type') == type_rev]

        return jsonify({'revenus': filtered}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/revenus', methods=['POST'])
@jwt_required()
def create_revenu():
    """Create a new revenue entry."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        data = request.get_json() or {}
        montant = data.get('montant')
        source = data.get('source', '').strip()
        type_rev = data.get('type', 'ponctuel').strip()
        provenance = data.get('provenance', '').strip()
        mode_paiement = data.get('mode_paiement', 'especes').strip()
        moyen = data.get('moyen', '').strip()
        motif = data.get('motif', '').strip()
        description = data.get('description', '').strip()
        reference = data.get('reference', '').strip()
        recu_par = data.get('reçu_par') or data.get('recu_par')
        recu_par_nom = data.get('reçu_par_nom') or data.get('recu_par_nom') or claims.get('username')

        if montant is None or float(montant) <= 0 or not source:
            return jsonify({'error': 'montant (>0) and source are required'}), 400

        rev_data = {
            'montant': float(montant),
            'source': source,
            'type': type_rev,
            'provenance': provenance,
            'mode_paiement': mode_paiement,
            'moyen': moyen,
            'motif': motif,
            'description': description,
            'reference': reference,
            'reçu_par': recu_par if recu_par else None,
            'reçu_par_nom': recu_par_nom,
        }

        if data.get('date_revenu'):
            rev_data['date_revenu'] = data['date_revenu']

        clean_rev_data = {k: v for k, v in rev_data.items() if v is not None}

        result = supabase.table('revenus').insert(clean_rev_data).execute()
        return jsonify({'revenu': result.data[0]}), 201

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/revenus/<revenu_id>', methods=['PUT'])
@jwt_required()
def update_revenu(revenu_id):
    """Update an existing revenue entry."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        data = request.get_json() or {}
        update_data = {}
        fields = ['montant', 'source', 'type', 'provenance', 'mode_paiement', 'moyen', 
                  'motif', 'description', 'reference', 'reçu_par', 'reçu_par_nom', 'date_revenu']
        for field in fields:
            if field in data:
                update_data[field] = data[field]

        if 'montant' in update_data:
            update_data['montant'] = float(update_data['montant'])

        if not update_data:
            return jsonify({'error': 'No fields to update'}), 400

        result = supabase.table('revenus').update(update_data).eq('id', revenu_id).execute()
        if not result.data:
            return jsonify({'error': 'Revenue not found'}), 404

        return jsonify({'revenu': result.data[0]}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/revenus/<revenu_id>', methods=['DELETE'])
@jwt_required()
def delete_revenu(revenu_id):
    """Delete a revenue entry."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        supabase.table('revenus').delete().eq('id', revenu_id).execute()
        return jsonify({'message': 'Revenue deleted successfully'}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ─── STORAGE / INVENTAIRE ROUTES ─────────────────────────────────────────────

@app.route('/api/storage', methods=['GET'])
def get_storage():
    """Fetch all storage / inventory items. Public endpoint."""
    try:
        type_element = request.args.get('type_element')
        etat = request.args.get('etat')

        query = supabase.table('storage').select('*').order('created_at', desc=True)
        if type_element and type_element != 'all':
            query = query.eq('type_element', type_element)
        if etat and etat != 'all':
            query = query.eq('etat', etat)

        result = query.execute()
        return jsonify({'storage': result.data or []}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/storage', methods=['POST'])
@jwt_required()
def create_storage_item():
    """Create a new storage item."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        data = request.get_json() or {}
        nom_element = data.get('nom_element', '').strip()
        type_element = data.get('type_element', '').strip()
        date_acquisition = data.get('date_acquisition', '').strip()

        if not nom_element or not type_element or not date_acquisition:
            return jsonify({'error': 'nom_element, type_element, and date_acquisition are required'}), 400

        quantite = int(data.get('quantite', 1))
        quantite_utilisee = int(data.get('quantite_utilisee', 0))
        quantite_disponible = int(data.get('quantite_disponible', quantite - quantite_utilisee))

        valeur_estimee = data.get('valeur_estimee')
        valeur_val = float(valeur_estimee) if valeur_estimee is not None and str(valeur_estimee).strip() != '' else None

        item_data = {
            'nom_element': nom_element,
            'type_element': type_element,
            'categorie': data.get('categorie', '').strip(),
            'quantite': quantite,
            'quantite_disponible': max(0, quantite_disponible),
            'quantite_utilisee': max(0, quantite_utilisee),
            'photo_url': data.get('photo_url', '').strip(),
            'photo_data': data.get('photo_data', '').strip(),
            'date_acquisition': date_acquisition,
            'evenement_origine': data.get('evenement_origine', '').strip(),
            'depense_id': data.get('depense_id') if data.get('depense_id') else None,
            'membre_id': data.get('membre_id') if data.get('membre_id') else None,
            'membre_nom': data.get('membre_nom', '').strip(),
            'emplacement': data.get('emplacement', '').strip(),
            'etat': data.get('etat', 'neuf').strip(),
            'valeur_estimee': valeur_val,
            'description': data.get('description', '').strip(),
        }

        clean_item_data = {k: v for k, v in item_data.items() if v is not None}

        result = supabase.table('storage').insert(clean_item_data).execute()
        return jsonify({'item': result.data[0]}), 201

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/storage/<item_id>', methods=['PUT'])
@jwt_required()
def update_storage_item(item_id):
    """Update an existing storage item."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        data = request.get_json() or {}
        update_data = {}
        fields = [
            'nom_element', 'type_element', 'categorie', 'quantite', 'quantite_disponible',
            'quantite_utilisee', 'photo_url', 'photo_data', 'date_acquisition', 'evenement_origine',
            'depense_id', 'membre_id', 'membre_nom', 'emplacement', 'etat', 'valeur_estimee', 'description'
        ]
        for field in fields:
            if field in data:
                update_data[field] = data[field]

        if 'quantite' in update_data:
            update_data['quantite'] = int(update_data['quantite'])
        if 'quantite_disponible' in update_data:
            update_data['quantite_disponible'] = int(update_data['quantite_disponible'])
        if 'quantite_utilisee' in update_data:
            update_data['quantite_utilisee'] = int(update_data['quantite_utilisee'])
        if 'valeur_estimee' in update_data:
            val = update_data['valeur_estimee']
            update_data['valeur_estimee'] = float(val) if val is not None and str(val).strip() != '' else None

        if not update_data:
            return jsonify({'error': 'No fields to update'}), 400

        result = supabase.table('storage').update(update_data).eq('id', item_id).execute()
        if not result.data:
            return jsonify({'error': 'Item not found'}), 404

        return jsonify({'item': result.data[0]}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/storage/<item_id>', methods=['DELETE'])
@jwt_required()
def delete_storage_item(item_id):
    """Delete a storage item."""
    try:
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        supabase.table('storage').delete().eq('id', item_id).execute()
        return jsonify({'message': 'Item deleted successfully'}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ─── UTILITY ROUTES ───────────────────────────────────────────────────────────

@app.route('/api/protected', methods=['GET'])
@jwt_required()
def protected():
    user_id = get_jwt_identity()
    claims = get_jwt()
    return jsonify({'message': 'Access granted', 'user': {'id': user_id, **claims}}), 200


@app.route('/api/user', methods=['GET'])
@jwt_required()
def get_user():
    try:
        user_id = get_jwt_identity()
        claims = get_jwt()
        # Fetch email from DB since we don't store it in the token
        result = supabase.table('users').select('email').eq('id', user_id).execute()
        email = result.data[0]['email'] if result.data else None
        return jsonify({
            'id': user_id,
            'username': claims.get('username'),
            'role': claims.get('role'),
            'email': email
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'healthy', 'message': 'API is running'}), 200


@app.route('/', methods=['GET'])
def index():
    return jsonify({
        'message': 'Auth API is running',
        'endpoints': {
            'register': '/api/auth/register',
            'login': '/api/auth/login',
            'membres': '/api/membres',
            'cotisations': '/api/cotisations',
            'depenses': '/api/depenses',
            'revenus': '/api/revenus',
            'storage': '/api/storage',
            'health': '/api/health'
        }
    }), 200


if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    app.run(debug=True, host='0.0.0.0', port=port)