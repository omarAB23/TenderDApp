// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./Registry.sol";

/**
 * @title TenderManager
 * @notice Gestion décentralisée des appels d'offres par protocole Commit-Reveal,
 *         avec gestion automatique du quorum du jury et deuxième session de vote.
 */
contract TenderManager is Ownable {
    // ================================================
    // 1. CONSTANTES & ETATS DE L'APPEL D'OFFRES
    // ================================================

    uint256 public constant DUREE_DEUXIEME_SESSION_DEFAUT = 10 minutes;
    uint256 public constant DELAI_AUTO_DEUXIEME_SESSION = 2 minutes;

    enum Etat {
        Soumission,              // 0 : Dépôt des engagements d'offres
        RevelationOffres,        // 1 : Révélation des offres soumises
        EngagementVotes,         // 2 : Vote scellé du jury (Session 1 ou Session 2)
        RevelationVotes,         // 3 : Dépouillement / révélation des votes
        Cloture,                 // 4 : Marché clôturé avec calcul du résultat
        QuorumNonAtteint,        // 5 : Quorum Session 1 non atteint, 2e session prévue
        QuorumNonAtteintFinal    // 6 : Quorum Session 2 non atteint, échec définitif sans résultat
    }

    // ================================================
    // 2. STRUCTURES
    // ================================================

    struct AppelOffre {
        uint256 id;
        string cidCahierDesCharges;
        uint256 dateDebutPhase;
        uint256 dateFinSoumission;
        uint256 dateFinRevelationOffres;
        uint256 dateFinEngagementVotes;
        uint256 dateFinRevelationVotes;
        uint256 dureeRevelationOffres;
        uint256 dureeEngagementVotes;
        uint256 dureeRevelationVotes;
        uint256 dureeDeuxiemeSession;
        Etat etat;
        uint256 nombreOffres;
        uint256 totalMembres;
        uint256 quorumRequis;
        uint256 nombreVotesEngages;
        uint256 votesSessionCourante;
        uint256 nombreVotesReveles;
        uint256 numeroSession;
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

    IRegistry public registry;

    uint256 public prochainAppelOffreId = 1;

    // Appels d'offres
    mapping(uint256 => AppelOffre) private appelsOffres;

    // Offres par appel d'offres
    mapping(uint256 => mapping(uint256 => Offre)) private offres;

    // Une entreprise ne peut soumettre qu'une seule offre par appel d'offres
    mapping(uint256 => mapping(address => bool)) public aSoumis;

    // Snapshot immuable du jury pour chaque appel d'offres
    mapping(uint256 => mapping(address => bool)) public juryAutorisePourAppel;

    // Engagements secrets des votes (conservés entre la Session 1 et la Session 2)
    mapping(uint256 => mapping(address => bytes32)) public engagementsVotes;

    // Empêcher tout double engagement de vote sur un même appel d'offres (y compris entre sessions)
    mapping(uint256 => mapping(address => bool)) public aEngageVote;

    // Empêcher toute double révélation de vote
    mapping(uint256 => mapping(address => bool)) public aReveleVote;

    // ================================================
    // 4. EVENEMENTS (COMPATIBILITÉ + SUIVI TEMPS RÉEL)
    // ================================================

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

    // Événements historiques conservés + nouveaux événements enrichis (Section 8)
    event PhaseChangee(uint256 indexed tenderId, Etat nouvelEtat);
    event PhaseChanged(
        uint256 indexed tenderId,
        Etat nouvelEtat,
        uint256 dateDebutPhase,
        uint256 dateFinPhase
    );

    event VoteEngage(uint256 indexed tenderId, address indexed membre);
    event VoteCommitted(
        uint256 indexed tenderId,
        address indexed membre,
        uint256 nombreVotesEngages,
        uint256 quorumRequis,
        uint256 numeroSession
    );

    event QuorumReached(
        uint256 indexed tenderId,
        uint256 numeroSession,
        uint256 nombreVotesEngages,
        uint256 quorumRequis
    );

    event QuorumNotReached(
        uint256 indexed tenderId,
        uint256 numeroSession,
        uint256 nombreVotesEngages,
        uint256 quorumRequis
    );

    event SecondSessionScheduled(
        uint256 indexed tenderId,
        uint256 dureeDeuxiemeSession,
        uint256 quorumRequis
    );

    event SecondSessionStarted(
        uint256 indexed tenderId,
        uint256 deadlineVote,
        uint256 quorumRequis
    );

    event VoteRevele(
        uint256 indexed tenderId,
        address indexed membre,
        uint256 offerId
    );
    event VoteRevealed(
        uint256 indexed tenderId,
        address indexed membre,
        uint256 offerId
    );

    event AppelOffreCloture(
        uint256 indexed tenderId,
        uint256 offreGagnanteId,
        uint256 nombreVotes
    );
    event TenderClosed(
        uint256 indexed tenderId,
        uint256 offreGagnanteId,
        uint256 nombreVotesReveles
    );

    // ================================================
    // 5. CONSTRUCTEUR
    // ================================================

    constructor(
        address initialOwner,
        address registryAddress
    ) Ownable(initialOwner) {
        require(initialOwner != address(0), "Invalid owner");
        require(registryAddress != address(0), "Invalid registry address");
        registry = IRegistry(registryAddress);
    }

    // ================================================
    // 6. CREATION D'UN APPEL D'OFFRES (SNAPSHOT & QUORUM)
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

        address[] memory activeJury = registry.getJuryMembers();
        uint256 juryLen = activeJury.length;
        require(juryLen > 0, "Empty jury");

        uint256 id = prochainAppelOffreId++;
        AppelOffre storage a = appelsOffres[id];

        a.id = id;
        a.cidCahierDesCharges = cid;
        a.dateDebutPhase = block.timestamp;
        a.dateFinSoumission = block.timestamp + dureeSoumission;
        a.dateFinRevelationOffres = a.dateFinSoumission + dureeRevelationOffres;
        a.dateFinEngagementVotes =
            a.dateFinRevelationOffres +
            dureeEngagementVotes;
        a.dateFinRevelationVotes =
            a.dateFinEngagementVotes +
            dureeRevelationVotes;

        a.dureeRevelationOffres = dureeRevelationOffres;
        a.dureeEngagementVotes = dureeEngagementVotes;
        a.dureeRevelationVotes = dureeRevelationVotes;
        a.dureeDeuxiemeSession = DUREE_DEUXIEME_SESSION_DEFAUT;

        a.etat = Etat.Soumission;
        a.totalMembres = juryLen;
        a.quorumRequis = (juryLen / 2) + 1;
        a.numeroSession = 1;

        for (uint256 i = 0; i < juryLen; i++) {
            juryAutorisePourAppel[id][activeJury[i]] = true;
        }

        emit AppelOffreCree(id, cid);
        emit PhaseChanged(id, Etat.Soumission, a.dateDebutPhase, a.dateFinSoumission);

        return id;
    }

    // ================================================
    // 7. SOUMISSION SCELLEE DES OFFRES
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
    // 8. REVELATION DES OFFRES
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
    // 9. ENGAGEMENT DU VOTE & SUIVI DU QUORUM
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

        uint256 totalEngages = ++a.nombreVotesEngages;
        a.votesSessionCourante++;

        emit VoteEngage(tenderId, msg.sender);
        emit VoteCommitted(
            tenderId,
            msg.sender,
            totalEngages,
            a.quorumRequis,
            a.numeroSession
        );

        if (totalEngages == a.quorumRequis) {
            emit QuorumReached(
                tenderId,
                a.numeroSession,
                totalEngages,
                a.quorumRequis
            );
        }
    }

    // ================================================
    // 10. REVELATION DU VOTE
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
        emit VoteRevealed(tenderId, msg.sender, offerId);
    }

    // ================================================
    // 11. GESTION DE LA DEUXIEME SESSION (ADMIN & AUTO)
    // ================================================

    /**
     * @notice Permet à l'administrateur de modifier la durée prévue de la 2e session
     *         avant que celle-ci n'ait démarré.
     */
    function modifierDureeDeuxiemeSession(
        uint256 tenderId,
        uint256 nouvelleDuree
    ) external onlyOwner {
        AppelOffre storage a = appelsOffres[tenderId];
        require(a.id != 0, "Tender not found");
        require(nouvelleDuree > 0, "Invalid duration");
        require(
            a.numeroSession == 1 || a.etat == Etat.QuorumNonAtteint,
            "Second session already started"
        );
        require(
            a.etat != Etat.Cloture && a.etat != Etat.QuorumNonAtteintFinal,
            "Tender already finalized"
        );

        a.dureeDeuxiemeSession = nouvelleDuree;
        emit SecondSessionScheduled(tenderId, nouvelleDuree, 1);
    }

    /**
     * @notice Permet à l'administrateur de programmer et démarrer immédiatement la 2e session
     *         lorsqu'un marché est dans l'état `QuorumNonAtteint`, en personnalisant sa durée.
     */
    function programmerDeuxiemeSession(
        uint256 tenderId,
        uint256 dureeSecondes
    ) external onlyOwner {
        AppelOffre storage a = appelsOffres[tenderId];
        require(a.id != 0, "Tender not found");
        require(a.etat == Etat.QuorumNonAtteint, "Not awaiting second session");
        require(dureeSecondes > 0, "Invalid duration");

        a.dureeDeuxiemeSession = dureeSecondes;
        _demarrerDeuxiemeSession(tenderId);
    }

    // ================================================
    // 12. VERIFICATION & TRANSITION AUTOMATIQUE DES PHASES
    // ================================================

    /**
     * @notice Vérifie en lecture seule si une transition de phase est valide à cet instant précis.
     */
    function peutAvancerPhase(
        uint256 tenderId
    ) public view returns (bool possible, string memory raison) {
        AppelOffre storage a = appelsOffres[tenderId];
        if (a.id == 0) {
            return (false, "Tender not found");
        }

        if (a.etat == Etat.Soumission) {
            if (block.timestamp >= a.dateFinSoumission) {
                return (true, "Submission deadline reached");
            }
            return (false, "Submission still open");
        }

        if (a.etat == Etat.RevelationOffres) {
            if (block.timestamp >= a.dateFinRevelationOffres) {
                return (true, "Offer reveal deadline reached");
            }
            return (false, "Offer reveal still open");
        }

        if (a.etat == Etat.EngagementVotes) {
            // Le scrutin reste ouvert jusqu'à la date limite pour permettre à tous les jurés de voter
            if (block.timestamp < a.dateFinEngagementVotes) {
                return (false, "Voting session still open until deadline");
            }
            if (a.nombreVotesEngages >= a.quorumRequis) {
                return (true, "Voting deadline reached with quorum satisfied");
            }
            if (a.numeroSession == 1) {
                return (true, "Session 1 deadline expired without quorum");
            }
            return (true, "Session 2 deadline expired without quorum");
        }

        if (a.etat == Etat.QuorumNonAtteint) {
            if (block.timestamp >= a.dateDebutPhase + DELAI_AUTO_DEUXIEME_SESSION) {
                return (true, "Second session auto-start ready");
            }
            return (false, "Waiting for admin or auto-start delay");
        }

        if (a.etat == Etat.RevelationVotes) {
            if (block.timestamp >= a.dateFinRevelationVotes) {
                return (true, "Vote reveal deadline reached");
            }
            return (false, "Vote reveal still open");
        }

        return (false, "Tender finalized");
    }

    /**
     * @notice Fonction publique sécurisée de transition d'état (appelable par le scheduler backend
     *         ou tout participant). Toutes les conditions de quorum et d'échéance sont vérifiées on-chain.
     */
    function avancerPhase(uint256 tenderId) external {
        AppelOffre storage a = appelsOffres[tenderId];
        require(a.id != 0, "Tender not found");

        if (
            a.etat == Etat.Soumission && block.timestamp >= a.dateFinSoumission
        ) {
            _passerARevelationOffres(tenderId);
            return;
        }

        if (
            a.etat == Etat.RevelationOffres &&
            block.timestamp >= a.dateFinRevelationOffres
        ) {
            _passerAEngagementVotesSession1(tenderId);
            return;
        }

        if (
            a.etat == Etat.EngagementVotes &&
            block.timestamp >= a.dateFinEngagementVotes
        ) {
            if (a.nombreVotesEngages >= a.quorumRequis) {
                _passerARevelationVotes(tenderId);
            } else if (a.numeroSession == 1) {
                _passerAQuorumNonAtteint(tenderId);
            } else {
                _passerAQuorumNonAtteintFinal(tenderId);
            }
            return;
        }

        if (
            a.etat == Etat.QuorumNonAtteint &&
            block.timestamp >= a.dateDebutPhase + DELAI_AUTO_DEUXIEME_SESSION
        ) {
            _demarrerDeuxiemeSession(tenderId);
            return;
        }

        if (
            a.etat == Etat.RevelationVotes &&
            block.timestamp >= a.dateFinRevelationVotes
        ) {
            _cloturerAppelOffre(tenderId);
            return;
        }

        revert("Transition not available");
    }

    // ================================================
    // 13. TRANSITIONS INTERNES
    // ================================================

    function _passerARevelationOffres(uint256 tenderId) internal {
        AppelOffre storage a = appelsOffres[tenderId];
        a.etat = Etat.RevelationOffres;
        a.dateDebutPhase = block.timestamp;
        a.dateFinRevelationOffres = block.timestamp + a.dureeRevelationOffres;
        a.dateFinEngagementVotes =
            a.dateFinRevelationOffres +
            a.dureeEngagementVotes;
        a.dateFinRevelationVotes =
            a.dateFinEngagementVotes +
            a.dureeRevelationVotes;

        emit PhaseChangee(tenderId, Etat.RevelationOffres);
        emit PhaseChanged(
            tenderId,
            Etat.RevelationOffres,
            a.dateDebutPhase,
            a.dateFinRevelationOffres
        );
    }

    function _passerAEngagementVotesSession1(uint256 tenderId) internal {
        AppelOffre storage a = appelsOffres[tenderId];
        a.etat = Etat.EngagementVotes;
        a.numeroSession = 1;
        a.quorumRequis = (a.totalMembres / 2) + 1;
        a.dateDebutPhase = block.timestamp;
        a.dateFinEngagementVotes = block.timestamp + a.dureeEngagementVotes;
        a.dateFinRevelationVotes =
            a.dateFinEngagementVotes +
            a.dureeRevelationVotes;

        emit PhaseChangee(tenderId, Etat.EngagementVotes);
        emit PhaseChanged(
            tenderId,
            Etat.EngagementVotes,
            a.dateDebutPhase,
            a.dateFinEngagementVotes
        );
    }

    function _passerAQuorumNonAtteint(uint256 tenderId) internal {
        AppelOffre storage a = appelsOffres[tenderId];
        uint256 ancienQuorum = a.quorumRequis;

        a.etat = Etat.QuorumNonAtteint;
        a.dateDebutPhase = block.timestamp;
        a.quorumRequis = 1;

        emit QuorumNotReached(tenderId, 1, a.nombreVotesEngages, ancienQuorum);
        emit SecondSessionScheduled(tenderId, a.dureeDeuxiemeSession, 1);
        emit PhaseChangee(tenderId, Etat.QuorumNonAtteint);
        emit PhaseChanged(
            tenderId,
            Etat.QuorumNonAtteint,
            a.dateDebutPhase,
            a.dateDebutPhase + DELAI_AUTO_DEUXIEME_SESSION
        );
    }

    function _demarrerDeuxiemeSession(uint256 tenderId) internal {
        AppelOffre storage a = appelsOffres[tenderId];

        a.numeroSession = 2;
        a.quorumRequis = 1;
        a.votesSessionCourante = 0;
        a.etat = Etat.EngagementVotes;
        a.dateDebutPhase = block.timestamp;
        a.dateFinEngagementVotes = block.timestamp + a.dureeDeuxiemeSession;
        a.dateFinRevelationVotes =
            a.dateFinEngagementVotes +
            a.dureeRevelationVotes;

        emit SecondSessionScheduled(tenderId, a.dureeDeuxiemeSession, 1);
        emit SecondSessionStarted(tenderId, a.dateFinEngagementVotes, 1);
        emit PhaseChangee(tenderId, Etat.EngagementVotes);
        emit PhaseChanged(
            tenderId,
            Etat.EngagementVotes,
            a.dateDebutPhase,
            a.dateFinEngagementVotes
        );
    }

    function _passerARevelationVotes(uint256 tenderId) internal {
        AppelOffre storage a = appelsOffres[tenderId];
        require(a.nombreVotesEngages >= a.quorumRequis, "Quorum not met");

        a.etat = Etat.RevelationVotes;
        a.dateDebutPhase = block.timestamp;
        a.dateFinRevelationVotes = block.timestamp + a.dureeRevelationVotes;

        emit PhaseChangee(tenderId, Etat.RevelationVotes);
        emit PhaseChanged(
            tenderId,
            Etat.RevelationVotes,
            a.dateDebutPhase,
            a.dateFinRevelationVotes
        );
    }

    function _passerAQuorumNonAtteintFinal(uint256 tenderId) internal {
        AppelOffre storage a = appelsOffres[tenderId];

        a.etat = Etat.QuorumNonAtteintFinal;
        a.dateDebutPhase = block.timestamp;
        a.offreGagnanteId = 0;
        a.estCloture = false;

        emit QuorumNotReached(
            tenderId,
            2,
            a.nombreVotesEngages,
            a.quorumRequis
        );
        emit PhaseChangee(tenderId, Etat.QuorumNonAtteintFinal);
        emit PhaseChanged(
            tenderId,
            Etat.QuorumNonAtteintFinal,
            a.dateDebutPhase,
            0
        );
    }

    // ================================================
    // 14. CLOTURE ET ATTRIBUTION
    // ================================================

    function _cloturerAppelOffre(uint256 tenderId) internal {
        AppelOffre storage a = appelsOffres[tenderId];
        require(a.nombreVotesEngages >= a.quorumRequis, "Quorum not met");

        uint256 gagnant = 0;

        if (a.nombreVotesReveles > 0) {
            for (uint256 i = 1; i <= a.nombreOffres; i++) {
                uint256 votes = offres[tenderId][i].nombreVotes;
                if (votes > a.nombreVotesReveles / 2) {
                    gagnant = i;
                    break;
                }
            }
        }

        a.offreGagnanteId = gagnant;
        a.estCloture = true;
        a.etat = Etat.Cloture;
        a.dateDebutPhase = block.timestamp;

        emit PhaseChangee(tenderId, Etat.Cloture);
        emit PhaseChanged(tenderId, Etat.Cloture, a.dateDebutPhase, 0);
        emit AppelOffreCloture(tenderId, gagnant, a.nombreVotesReveles);
        emit TenderClosed(tenderId, gagnant, a.nombreVotesReveles);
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
}
