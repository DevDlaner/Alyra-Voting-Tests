# Voting - Tests unitaires

Exercice de tests unitaires du smart contract `Voting` avec Hardhat, Ethers et Chai.

## Lancer les tests

```bash
npx hardhat test test/Voting.ts
```

## Tests effectués

### 1. Déploiement

Vérification de l'état initial du contrat :

- `workflowStatus` est initialisé à `RegisteringVoters`
- `winningProposalID` est initialisé à `0`

### 2. Enregistrement des votants

Vérification de l'ajout d'un votant :

- émission de l'événement `VoterRegistered`
- le votant est bien enregistré
- `isRegistered == true`
- `hasVoted == false`
- `votedProposalId == 0`

### 3. Workflow complet

Un scénario complet est exécuté afin de vérifier le déroulement normal d'un vote.

#### Enregistrement d'un votant
#### Démarrage de l'enregistrement des propositions
- création automatique de la proposition `0`
- vérification que la proposition `0` est `"GENESIS"`- 
#### Ajout d'une proposition
- ajout d'une proposition par un votant enregistré
- émission de l'événement `ProposalRegistered`
#### Fin de l'enregistrement des propositions
#### Démarrage de la session de vote
- passage de `ProposalsRegistrationEnded` à `VotingSessionStarted`
- émission de l'événement `WorkflowStatusChange`
#### Vote
- émission de l'événement `Voted`
#### Fin de la session de vote
#### Décompte des votes
- vérification de `winningProposalID`
  
### 4. Reverts et sécurité de base

Vérification de plusieurs appels interdits :

- un utilisateur non enregistré ne peut pas proposer
- un votant ne peut pas proposer avant l'ouverture de la phase de propositions
- un votant ne peut pas voter pour une proposition inexistante
- un votant ne peut pas voter deux fois

## Organisation des tests

Le fichier de tests est divisé en quatre groupes :

```text
Deployment
Voter registration
Complete workflow
Reverts / basic security
```

Le test `Complete workflow` affiche également des logs à chaque étape afin de suivre facilement le déroulement du vote et d'identifier l'étape atteinte en cas d'erreur.
