# Refonte Admin — Dashboards détaillés

Objectif : enrichir chaque section admin avec stats, graphiques (Recharts) et tableaux détaillés, sans filtre temporel par défaut (tout l'historique, avec filtres optionnels).

## Pages à enrichir

### 1. AdminDashboard (vue d'ensemble) — refonte complète
- **KPI cards** : utilisateurs total, prestataires (approuvés/en attente), soirées (approuvées/en attente), réservations (par statut), tickets vendus, revenus totaux (€)
- **Graphique 1 — Croissance** : courbe inscriptions utilisateurs par mois (12 derniers mois)
- **Graphique 2 — Activité** : barres réservations + tickets par mois
- **Graphique 3 — Revenus** : aire des revenus (bookings acceptés + tickets payés) par mois
- **Donut** : répartition prestataires par catégorie
- **Top 5** : prestataires (par note × avis), events (par tickets vendus)

### 2. AdminUsers — enrichi
- KPIs : total, par rôle (admin/prestataire/client/organisateur), nouveaux 30j, sans rôle sélectionné
- Graphique : inscriptions par mois (barres)
- Tableau enrichi : ajout colonnes "nb réservations", "nb tickets", "dernière activité"
- Filtres existants conservés + filtre par rôle

### 3. AdminProviders — enrichi
- KPIs : total, approuvés, en attente, masqués, note moyenne globale
- Graphique : répartition par catégorie (barres horizontales)
- Graphique : créations par mois
- Tableau : ajout "nb réservations", "CA total", "modules actifs"

### 4. AdminEvents — enrichi
- KPIs : total events, approuvés, à venir, tickets vendus, CA tickets
- Graphique : tickets vendus par mois
- Graphique : top 10 events par CA
- Tableau : ajout colonnes "tickets vendus", "CA", "taux remplissage estimé"

### 5. AdminModeration — enrichi
- KPIs : signalements ouverts, résolus, total, temps moyen de traitement
- Graphique : signalements par motif (donut)
- Graphique : volume par mois
- Top cibles signalées

### 6. AdminPayments — enrichi
- KPIs : CA total, CA bookings, CA tickets, ticket moyen, par devise
- Graphique : revenus par mois (aire empilée bookings/tickets)
- Top 10 prestataires par revenus
- Top 10 events par revenus
- Tableau transactions récentes

### 7. AdminAuditLog — enrichi
- KPIs : actions total, par admin (top), par type d'action
- Graphique : volume par jour (30 derniers jours)
- Filtres : par admin, par type d'action, par cible, recherche
- Export CSV

## Détails techniques

- Librairie : `recharts` (déjà présente probablement, sinon `bun add recharts`)
- Composants graphiques réutilisables dans `src/components/admin/charts/` :
  - `StatCard.tsx` — carte KPI avec icône, valeur, delta optionnel
  - `LineChartCard.tsx`, `BarChartCard.tsx`, `AreaChartCard.tsx`, `DonutChartCard.tsx`
- Hook `src/hooks/admin/useAdminStats.ts` regroupant les requêtes Supabase agrégées
- Toutes les requêtes via Supabase client avec RLS admin existant (`has_role`)
- Tokens design semantic (pas de couleurs custom)
- Responsive : grid 1 col mobile, 2-4 cols desktop
- Tout l'historique par défaut, filtre période optionnel (Select : Tout / 7j / 30j / 90j / 12 mois) sur chaque page

## Pages NON modifiées
- AdminAds (déjà fonctionnel, pas demandé)
- AdminLayout (navigation conservée)
