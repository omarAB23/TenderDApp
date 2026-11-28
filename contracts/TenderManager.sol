// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";

contract TenderManager is Ownable {
    // ================================================
    // 1. ETATS DE L'APPEL D'OFFRES
    // ================================================

    enum Etat {
        Soumission,
        RevelationOffres,
        EngagementVotes,
        RevelationVotes,
        Cloture
    }

    // ================================================
    // 2. STRUCTURES
    // ================================================

    struct AppelOffre {
        uint256 id;
        string cidCahierDesCharges;
        uint256 dateFinSoumission;
        uint256 dateFinRevelationOffres;
        uint256 dateFinEngagementVotes;
        uint256 dateFinRevelationVotes;
        Etat etat;
        uint256 nombreOffres;
        uint256 nombreVotesReveles;
        uint256 offreGagnanteId;
        bool estCloture;
    }

    struct Offre {
        uint256 id;
        address entreprise;
        // Hash de l'offre avant révélation
        bytes32 commitment;
        // Hash du document technique
        bytes32 hashDocument;
        // CID du document stocké sur IPFS
        string cidDocument;
        // Informations révélées
        uint256 montant;
        uint256 delai;
        uint256 nombreVotes;
        bool estRevelee;
    }

    // ================================================
    // 3. VARIABLES GLOBALES
    // ================================================

    uint256 public prochainAppelOffreId = 1;

    // Entreprises autorisées
    mapping(address => bool) public entreprisesAutorisees;

    // Membres du jury actuellement autorisés
    mapping(address => bool) public membresJury;

    // Appels d'offres
    mapping(uint256 => AppelOffre) private appelsOffres;

    // Offres par appel d'offres
    mapping(uint256 => mapping(uint256 => Offre)) private offres;

    // Une entreprise ne peut soumettre qu'une seule offre
    mapping(uint256 => mapping(address => bool)) public aSoumis;

    // Snapshot du jury pour chaque appel d'offres
    mapping(uint256 => mapping(address => bool)) public juryAutorisePourAppel;

    // Engagements des votes
    mapping(uint256 => mapping(address => bytes32)) public engagementsVotes;

    // Empêcher les doubles engagements
    mapping(uint256 => mapping(address => bool)) public aEngageVote;

    // Empêcher les doubles révélations
    mapping(uint256 => mapping(address => bool)) public aReveleVote;

    // ================================================
    // 4. EVENEMENTS
    // ================================================

    event EntrepriseAutorisee(address indexed entreprise);
    event EntrepriseRetiree(address indexed entreprise);

    event MembreJuryAjoute(address indexed membre);
    event MembreJuryRetire(address indexed membre);

    event AppelOffreCree(uint256 indexed tenderId, string cid);

    event OffreSoumise(
        uint256 indexed tenderId,
        uint256 indexed offerId,
        address indexed entreprise,
        bytes32 commitment
    );

    event OffreRevelee(
        uint256 indexed tenderId,
        uint256 indexed offerId,
        uint256 montant,
        uint256 delai
    );

    event PhaseChangee(uint256 indexed tenderId, Etat nouvelEtat);

    event VoteEngage(uint256 indexed tenderId, address indexed membre);

    event VoteRevele(
        uint256 indexed tenderId,
        address indexed membre,
        uint256 offerId
    );

    event AppelOffreCloture(
        uint256 indexed tenderId,
        uint256 offreGagnanteId,
        uint256 nombreVotes
    );

    // ================================================
    // 5. CONSTRUCTEUR
    // ================================================

    constructor(address initialOwner) Ownable(initialOwner) {
        require(initialOwner != address(0), "Invalid owner");
    }

    // ================================================
    // 6. GESTION DES ENTREPRISES
    // ================================================

    function autoriserEntreprise(address entreprise) external onlyOwner {
        require(entreprise != address(0), "Invalid address");

        require(!entreprisesAutorisees[entreprise], "Already authorized");

        entreprisesAutorisees[entreprise] = true;

        emit EntrepriseAutorisee(entreprise);
    }

    function retirerEntreprise(address entreprise) external onlyOwner {
        require(entreprisesAutorisees[entreprise], "Not authorized");

        entreprisesAutorisees[entreprise] = false;

        emit EntrepriseRetiree(entreprise);
    }

    // ================================================
    // 7. GESTION DU JURY
    // ================================================

    function ajouterMembreJury(address membre) external onlyOwner {
        require(membre != address(0), "Invalid address");

        require(!membresJury[membre], "Already jury member");

        membresJury[membre] = true;

        emit MembreJuryAjoute(membre);
    }

    function retirerMembreJury(address membre) external onlyOwner {
        require(membresJury[membre], "Not jury member");

        membresJury[membre] = false;

        emit MembreJuryRetire(membre);
    }

    // ================================================
    // 8. CREATION D'UN APPEL D'OFFRES
    // ================================================

    function creerAppelOffre(
        string calldata cid,
        uint256 dureeSoumission,
        uint256 dureeRevelationOffres,
        uint256 dureeEngagementVotes,
        uint256 dureeRevelationVotes
    ) external onlyOwner returns (uint256) {
        require(bytes(cid).length > 0, "Empty CID");

        require(
            dureeSoumission > 0 &&
                dureeRevelationOffres > 0 &&
                dureeEngagementVotes > 0 &&
                dureeRevelationVotes > 0,
            "Invalid duration"
        );

        uint256 id = prochainAppelOffreId++;

        uint256 debut = block.timestamp;

        uint256 finSoumission = debut + dureeSoumission;

        uint256 finRevelation = finSoumission + dureeRevelationOffres;

        uint256 finEngagement = finRevelation + dureeEngagementVotes;

        uint256 finRevelationVotes = finEngagement + dureeRevelationVotes;

        AppelOffre storage a = appelsOffres[id];

        a.id = id;
        a.cidCahierDesCharges = cid;

        a.dateFinSoumission = finSoumission;
        a.dateFinRevelationOffres = finRevelation;
        a.dateFinEngagementVotes = finEngagement;
        a.dateFinRevelationVotes = finRevelationVotes;

        a.etat = Etat.Soumission;

        // Snapshot du jury au moment de la création
        // Les changements futurs du jury ne modifieront
        // pas les membres autorisés pour cet appel.
        require(membresJuryCount > 0, "Empty jury");

        for (uint256 i = 0; i < membresJuryList.length; i++) {
            address membre = membresJuryList[i];

            if (membresJury[membre]) {
                juryAutorisePourAppel[id][membre] = true;
            }
        }

        emit AppelOffreCree(id, cid);

        return id;
    }

    // Liste des membres du jury
    address[] private membresJuryList;

    uint256 public membresJuryCount;

    // ================================================
    // 9. SOUMISSION SCELLEE DES OFFRES
    // ================================================

    function soumettreOffre(
        uint256 tenderId,
        bytes32 commitment,
        bytes32 hashDocument,
        string calldata cidDocument
    ) external {
        AppelOffre storage a = appelsOffres[tenderId];

        require(a.id != 0, "Tender not found");

        require(a.etat == Etat.Soumission, "Wrong phase");

        require(
            block.timestamp < a.dateFinSoumission,
            "Submission deadline passed"
        );

        require(entreprisesAutorisees[msg.sender], "Unauthorized company");

        require(!aSoumis[tenderId][msg.sender], "Already submitted");

        require(commitment != bytes32(0), "Empty commitment");

        require(hashDocument != bytes32(0), "Empty document hash");

        require(bytes(cidDocument).length > 0, "Empty CID");

        uint256 offerId = ++a.nombreOffres;

        offres[tenderId][offerId] = Offre({
            id: offerId,
            entreprise: msg.sender,
            commitment: commitment,
            hashDocument: hashDocument,
            cidDocument: cidDocument,
            montant: 0,
            delai: 0,
            nombreVotes: 0,
            estRevelee: false
        });

        aSoumis[tenderId][msg.sender] = true;

        emit OffreSoumise(tenderId, offerId, msg.sender, commitment);
    }

    // ================================================
    // 10. REVELATION DES OFFRES
    // ================================================

    function revelerOffre(
        uint256 tenderId,
        uint256 offerId,
        uint256 montant,
        uint256 delai,
        bytes32 salt
    ) external {
        AppelOffre storage a = appelsOffres[tenderId];

        require(a.id != 0, "Tender not found");

        require(a.etat == Etat.RevelationOffres, "Wrong phase");

        require(
            block.timestamp < a.dateFinRevelationOffres,
            "Reveal deadline passed"
        );

        Offre storage o = offres[tenderId][offerId];

        require(o.id != 0, "Offer not found");

        require(o.entreprise == msg.sender, "Not offer owner");

        require(!o.estRevelee, "Already revealed");

        require(montant > 0 && delai > 0, "Invalid values");

        // Recalcul du commitment initial
        bytes32 hashCalcule = keccak256(
            abi.encode(
                address(this),
                block.chainid,
                tenderId,
                msg.sender,
                montant,
                delai,
                o.hashDocument,
                salt
            )
        );

        require(hashCalcule == o.commitment, "Commitment mismatch");

        o.montant = montant;
        o.delai = delai;
        o.estRevelee = true;

        emit OffreRevelee(tenderId, offerId, montant, delai);
    }

    // ================================================
    // 11. ENGAGEMENT DU VOTE
    // ================================================

    function engagerVote(uint256 tenderId, bytes32 commitment) external {
        AppelOffre storage a = appelsOffres[tenderId];

        require(a.id != 0, "Tender not found");

        require(a.etat == Etat.EngagementVotes, "Wrong phase");

        require(
            block.timestamp < a.dateFinEngagementVotes,
            "Commit deadline passed"
        );

        require(
            juryAutorisePourAppel[tenderId][msg.sender],
            "Not authorized jury member"
        );

        require(!aEngageVote[tenderId][msg.sender], "Already committed");

        require(commitment != bytes32(0), "Empty commitment");

        engagementsVotes[tenderId][msg.sender] = commitment;

        aEngageVote[tenderId][msg.sender] = true;

        emit VoteEngage(tenderId, msg.sender);
    }

    // ================================================
    // 12. REVELATION DU VOTE
    // ================================================

    function revelerVote(
        uint256 tenderId,
        uint256 offerId,
        bytes32 salt
    ) external {
        AppelOffre storage a = appelsOffres[tenderId];

        require(a.id != 0, "Tender not found");

        require(a.etat == Etat.RevelationVotes, "Wrong phase");

        require(
            block.timestamp < a.dateFinRevelationVotes,
            "Vote reveal deadline passed"
        );

        require(
            juryAutorisePourAppel[tenderId][msg.sender],
            "Not authorized jury member"
        );

        require(aEngageVote[tenderId][msg.sender], "No commitment");

        require(!aReveleVote[tenderId][msg.sender], "Already revealed");

        Offre storage o = offres[tenderId][offerId];

        require(o.id != 0 && o.estRevelee, "Invalid offer");

        // Vérification du hash du vote
        bytes32 hashCalcule = keccak256(
            abi.encode(
                address(this),
                block.chainid,
                tenderId,
                msg.sender,
                offerId,
                salt
            )
        );

        require(
            hashCalcule == engagementsVotes[tenderId][msg.sender],
            "Vote commitment mismatch"
        );

        aReveleVote[tenderId][msg.sender] = true;

        o.nombreVotes++;

        a.nombreVotesReveles++;

        emit VoteRevele(tenderId, msg.sender, offerId);
    }

    // ================================================
    // 13. TRANSITION DES PHASES
    // ================================================

    function avancerPhase(uint256 tenderId) external {
        AppelOffre storage a = appelsOffres[tenderId];

        require(a.id != 0, "Tender not found");

        if (
            a.etat == Etat.Soumission && block.timestamp >= a.dateFinSoumission
        ) {
            a.etat = Etat.RevelationOffres;
        } else if (
            a.etat == Etat.RevelationOffres &&
            block.timestamp >= a.dateFinRevelationOffres
        ) {
            a.etat = Etat.EngagementVotes;
        } else if (
            a.etat == Etat.EngagementVotes &&
            block.timestamp >= a.dateFinEngagementVotes
        ) {
            a.etat = Etat.RevelationVotes;
        } else if (
            a.etat == Etat.RevelationVotes &&
            block.timestamp >= a.dateFinRevelationVotes
        ) {
            _cloturerAppelOffre(tenderId);

            return;
        } else {
            revert("Transition not available");
        }

        emit PhaseChangee(tenderId, a.etat);
    }

    // ================================================
    // 14. CLOTURE ET ATTRIBUTION
    // ================================================

    function _cloturerAppelOffre(uint256 tenderId) internal {
        AppelOffre storage a = appelsOffres[tenderId];

        uint256 gagnant = 0;

        // Majorité absolue des votes révélés
        for (uint256 i = 1; i <= a.nombreOffres; i++) {
            uint256 votes = offres[tenderId][i].nombreVotes;

            if (votes > a.nombreVotesReveles / 2) {
                gagnant = i;
                break;
            }
        }

        a.offreGagnanteId = gagnant;

        a.estCloture = true;

        a.etat = Etat.Cloture;

        emit PhaseChangee(tenderId, Etat.Cloture);

        emit AppelOffreCloture(tenderId, gagnant, a.nombreVotesReveles);
    }

    // ================================================
    // 15. CONSULTATION
    // ================================================

    function getAppelOffre(
        uint256 tenderId
    ) external view returns (AppelOffre memory) {
        require(appelsOffres[tenderId].id != 0, "Tender not found");

        return appelsOffres[tenderId];
    }

    function getOffre(
        uint256 tenderId,
        uint256 offerId
    ) external view returns (Offre memory) {
        require(offres[tenderId][offerId].id != 0, "Offer not found");

        return offres[tenderId][offerId];
    }

    // ================================================
    // 16. GESTION DE LA LISTE DU JURY
    // ================================================

    function ajouterJuryALaListe(address membre) external onlyOwner {
        require(membre != address(0), "Invalid address");

        membresJuryList.push(membre);

        membresJuryCount++;
    }
}
