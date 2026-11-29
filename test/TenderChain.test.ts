import { expect } from "chai";
import { network } from "hardhat";
import { validateJuryMembers } from "../config/jury.config.js";

const { ethers, networkHelpers } = await network.create();

describe("TenderChain – Rôles, Automatisation des phases, Vote Commit-Reveal & Quorum (Session 1 & 2)", function () {
  const CID_SPEC = "QmZ4tDuvesekSs4qM5ZBKpXiZGun7S2CYtEZRB3DYXkjGx";
  const CID_DOC_1 = "QmOfferDocumentCompanyOne111111111111111111111";
  const CID_DOC_2 = "QmOfferDocumentCompanyTwo222222222222222222222";
  const HASH_DOC_1 = ethers.keccak256(ethers.toUtf8Bytes("pdf-content-company-1"));
  const HASH_DOC_2 = ethers.keccak256(ethers.toUtf8Bytes("pdf-content-company-2"));

  const DUREE_SOUMISSION = 600n;          // 10 min
  const DUREE_REVELATION_OFFRES = 600n;   // 10 min
  const DUREE_ENGAGEMENT_VOTES = 600n;    // 10 min
  const DUREE_REVELATION_VOTES = 600n;    // 10 min

  function computeOfferCommitment(
    contractAddress: string,
    chainId: bigint,
    tenderId: bigint,
    companyAddress: string,
    montant: bigint,
    delai: bigint,
    hashDocument: string,
    salt: string
  ): string {
    const coder = ethers.AbiCoder.defaultAbiCoder();
    return ethers.keccak256(
      coder.encode(
        ["address", "uint256", "uint256", "address", "uint256", "uint256", "bytes32", "bytes32"],
        [
          contractAddress,
          chainId,
          tenderId,
          companyAddress,
          montant,
          delai,
          hashDocument,
          salt,
        ]
      )
    );
  }

  function computeVoteCommitment(
    contractAddress: string,
    chainId: bigint,
    tenderId: bigint,
    juryAddress: string,
    offerId: bigint,
    salt: string
  ): string {
    const coder = ethers.AbiCoder.defaultAbiCoder();
    return ethers.keccak256(
      coder.encode(
        ["address", "uint256", "uint256", "address", "uint256", "bytes32"],
        [contractAddress, chainId, tenderId, juryAddress, offerId, salt]
      )
    );
  }

  async function deployTenderChainFixture() {
    const [
      admin,
      jury1,
      jury2,
      jury3,
      jury4,
      jury5,
      company1,
      company2,
      relayer,
      outsider,
    ] = await ethers.getSigners();

    const predefinedJury = [jury1.address, jury2.address, jury3.address];

    const registry = await ethers.deployContract(
      "Registry",
      [admin.address, predefinedJury],
      admin
    );
    const registryAddress = await registry.getAddress();

    const tenderManager = await ethers.deployContract(
      "TenderManager",
      [admin.address, registryAddress],
      admin
    );
    const tenderManagerAddress = await tenderManager.getAddress();
    const { chainId } = await ethers.provider.getNetwork();

    return {
      registry,
      registryAddress,
      tenderManager,
      tenderManagerAddress,
      chainId,
      admin,
      jury1,
      jury2,
      jury3,
      jury4,
      jury5,
      company1,
      company2,
      relayer,
      outsider,
      predefinedJury,
    };
  }

  /**
   * Prépare un appel d'offres #1 amené jusqu'au début de la phase EngagementVotes (Session 1)
   * avec 2 offres soumises et révélées (Offre #1 de company1 et Offre #2 de company2).
   */
  async function setupTenderReadyForVotingFixture() {
    const base = await deployTenderChainFixture();
    const { tenderManager, tenderManagerAddress, chainId, admin, company1, company2, relayer } =
      base;

    await tenderManager
      .connect(admin)
      .creerAppelOffre(
        CID_SPEC,
        DUREE_SOUMISSION,
        DUREE_REVELATION_OFFRES,
        DUREE_ENGAGEMENT_VOTES,
        DUREE_REVELATION_VOTES
      );
    const tenderId = 1n;

    const montant1 = ethers.parseEther("12");
    const delai1 = 30n;
    const salt1 = ethers.hexlify(ethers.randomBytes(32));
    const comm1 = computeOfferCommitment(
      tenderManagerAddress,
      chainId,
      tenderId,
      company1.address,
      montant1,
      delai1,
      HASH_DOC_1,
      salt1
    );

    const montant2 = ethers.parseEther("10");
    const delai2 = 25n;
    const salt2 = ethers.hexlify(ethers.randomBytes(32));
    const comm2 = computeOfferCommitment(
      tenderManagerAddress,
      chainId,
      tenderId,
      company2.address,
      montant2,
      delai2,
      HASH_DOC_2,
      salt2
    );

    await tenderManager.connect(company1).soumettreOffre(tenderId, comm1, HASH_DOC_1, CID_DOC_1);
    await tenderManager.connect(company2).soumettreOffre(tenderId, comm2, HASH_DOC_2, CID_DOC_2);

    // Expiration Soumission -> RevelationOffres via le relayer d'automatisation
    await networkHelpers.time.increase(Number(DUREE_SOUMISSION) + 1);
    await tenderManager.connect(relayer).avancerPhase(tenderId);

    await tenderManager.connect(company1).revelerOffre(tenderId, 1n, montant1, delai1, salt1);
    await tenderManager.connect(company2).revelerOffre(tenderId, 2n, montant2, delai2, salt2);

    // Expiration RevelationOffres -> EngagementVotes (Session 1)
    await networkHelpers.time.increase(Number(DUREE_REVELATION_OFFRES) + 1);
    await tenderManager.connect(relayer).avancerPhase(tenderId);

    return { ...base, tenderId };
  }

  // =========================================================================
  // 1. ADMINISTRATEUR & REGISTRY
  // =========================================================================
  describe("1. Administrateur & Registry.sol", function () {
    it("Définit le déployeur comme owner et bloque les appels non autorisés", async function () {
      const { registry, tenderManager, admin, company1, jury1, jury4 } =
        await networkHelpers.loadFixture(deployTenderChainFixture);

      expect(await registry.owner()).to.equal(admin.address);
      expect(await tenderManager.owner()).to.equal(admin.address);

      await expect(
        tenderManager
          .connect(company1)
          .creerAppelOffre(
            CID_SPEC,
            DUREE_SOUMISSION,
            DUREE_REVELATION_OFFRES,
            DUREE_ENGAGEMENT_VOTES,
            DUREE_REVELATION_VOTES
          )
      )
        .to.be.revertedWithCustomError(tenderManager, "OwnableUnauthorizedAccount")
        .withArgs(company1.address);

      await expect(registry.connect(jury1).registerJuryMember(jury4.address))
        .to.be.revertedWithCustomError(registry, "OwnableUnauthorizedAccount")
        .withArgs(jury1.address);
    });

    it("Refuse la création d'un appel d'offres si Registry ne contient aucun membre actif", async function () {
      const [admin] = await ethers.getSigners();
      const emptyReg = await ethers.deployContract("Registry", [admin.address, []], admin);
      const tm = await ethers.deployContract(
        "TenderManager",
        [admin.address, await emptyReg.getAddress()],
        admin
      );

      await expect(
        tm
          .connect(admin)
          .creerAppelOffre(
            CID_SPEC,
            DUREE_SOUMISSION,
            DUREE_REVELATION_OFFRES,
            DUREE_ENGAGEMENT_VOTES,
            DUREE_REVELATION_VOTES
          )
      ).to.be.revertedWith("Empty jury");
    });
  });

  // =========================================================================
  // 2. AUTOMATISATION DES PHASES & PROTECTION CONTRE LES DOUBLES TRANSITIONS
  // =========================================================================
  describe("2. Automatisation des phases & Protection anti-double transition", function () {
    it("Refuse tout passage avant la deadline et empêche toute double transition simultanée", async function () {
      const { tenderManager, admin, relayer, outsider } =
        await networkHelpers.loadFixture(deployTenderChainFixture);

      await tenderManager
        .connect(admin)
        .creerAppelOffre(
          CID_SPEC,
          DUREE_SOUMISSION,
          DUREE_REVELATION_OFFRES,
          DUREE_ENGAGEMENT_VOTES,
          DUREE_REVELATION_VOTES
        );
      const tenderId = 1n;

      // Avant la deadline : peutAvancerPhase retourne false et avancerPhase revert
      const [canBefore] = await tenderManager.peutAvancerPhase(tenderId);
      expect(canBefore).to.equal(false);
      await expect(tenderManager.connect(relayer).avancerPhase(tenderId)).to.be.revertedWith(
        "Transition not available"
      );

      // Expiration de Soumission
      await networkHelpers.time.increase(Number(DUREE_SOUMISSION) + 1);
      const [canAfter, reason] = await tenderManager.peutAvancerPhase(tenderId);
      expect(canAfter).to.equal(true);
      expect(reason).to.equal("Submission deadline reached");

      // 1er appel par le relayer : passe à RevelationOffres (Etat = 1)
      await expect(tenderManager.connect(relayer).avancerPhase(tenderId))
        .to.emit(tenderManager, "PhaseChangee")
        .withArgs(tenderId, 1n);

      const afterFirst = await tenderManager.getAppelOffre(tenderId);
      expect(afterFirst.etat).to.equal(1n);

      // 2e appel immédiat (ex: transaction concurrente) : strictement refusé !
      await expect(tenderManager.connect(outsider).avancerPhase(tenderId)).to.be.revertedWith(
        "Transition not available"
      );
    });
  });

  // =========================================================================
  // 3. VOTE DU JURY (COMMIT-REVEAL)
  // =========================================================================
  describe("3. Vote scellé du jury & Contrôles de sécurité", function () {
    it("Permet à un juré autorisé d'engager puis révéler son vote, refuse les tiers, doubles votes et mauvais salts", async function () {
      const {
        tenderManager,
        tenderManagerAddress,
        chainId,
        tenderId,
        jury1,
        jury2,
        outsider,
        relayer,
      } = await networkHelpers.loadFixture(setupTenderReadyForVotingFixture);

      const salt1 = ethers.hexlify(ethers.randomBytes(32));
      const comm1 = computeVoteCommitment(
        tenderManagerAddress,
        chainId,
        tenderId,
        jury1.address,
        2n,
        salt1
      );

      const salt2 = ethers.hexlify(ethers.randomBytes(32));
      const comm2 = computeVoteCommitment(
        tenderManagerAddress,
        chainId,
        tenderId,
        jury2.address,
        2n,
        salt2
      );

      // 1. Adresse hors snapshot refusée
      const outsiderComm = computeVoteCommitment(
        tenderManagerAddress,
        chainId,
        tenderId,
        outsider.address,
        2n,
        salt1
      );
      await expect(
        tenderManager.connect(outsider).engagerVote(tenderId, outsiderComm)
      ).to.be.revertedWith("Not authorized jury member");

      // 2. Engagement valide de jury1
      await expect(tenderManager.connect(jury1).engagerVote(tenderId, comm1))
        .to.emit(tenderManager, "VoteCommitted")
        .withArgs(tenderId, jury1.address, 1n, 2n, 1n);

      // 3. Double vote refusé
      await expect(tenderManager.connect(jury1).engagerVote(tenderId, comm1)).to.be.revertedWith(
        "Already committed"
      );

      // 4. Engagement de jury2 -> atteint le quorum minimal (2/2), mais le scrutin reste ouvert jusqu'à la deadline
      await expect(tenderManager.connect(jury2).engagerVote(tenderId, comm2))
        .to.emit(tenderManager, "QuorumReached")
        .withArgs(tenderId, 1n, 2n, 2n);

      // Expiration de la date limite d'engagement des votes -> passage vers RevelationVotes
      await networkHelpers.time.increase(Number(DUREE_ENGAGEMENT_VOTES) + 1);
      await tenderManager.connect(relayer).avancerPhase(tenderId);

      // 5. Mauvais salt refusé à la révélation
      const wrongSalt = ethers.hexlify(ethers.randomBytes(32));
      await expect(
        tenderManager.connect(jury1).revelerVote(tenderId, 2n, wrongSalt)
      ).to.be.revertedWith("Vote commitment mismatch");

      // 6. Révélation valide + refus de double révélation
      await expect(tenderManager.connect(jury1).revelerVote(tenderId, 2n, salt1))
        .to.emit(tenderManager, "VoteRevealed")
        .withArgs(tenderId, jury1.address, 2n);

      await expect(
        tenderManager.connect(jury1).revelerVote(tenderId, 2n, salt1)
      ).to.be.revertedWith("Already revealed");
    });
  });

  // =========================================================================
  // 4. GESTION AUTOMATIQUE DU QUORUM & DEUXIÈME SESSION
  // =========================================================================
  describe("4. Calcul du Quorum, Passage anticipé & Deuxième Session", function () {
    it("Calcule exactement quorum = (totalMembres / 2) + 1 à partir du snapshot immuable du marché (1, 3, 4 et 5 membres)", async function () {
      const { admin, jury1, jury2, jury3, jury4, jury5 } =
        await networkHelpers.loadFixture(deployTenderChainFixture);

      const cases: Array<{ members: string[]; expectedQuorum: bigint }> = [
        { members: [jury1.address], expectedQuorum: 1n },
        { members: [jury1.address, jury2.address, jury3.address], expectedQuorum: 2n },
        {
          members: [jury1.address, jury2.address, jury3.address, jury4.address],
          expectedQuorum: 3n,
        },
        {
          members: [jury1.address, jury2.address, jury3.address, jury4.address, jury5.address],
          expectedQuorum: 3n,
        },
      ];

      for (const c of cases) {
        const reg = await ethers.deployContract("Registry", [admin.address, c.members], admin);
        const tm = await ethers.deployContract(
          "TenderManager",
          [admin.address, await reg.getAddress()],
          admin
        );
        await tm
          .connect(admin)
          .creerAppelOffre(
            CID_SPEC,
            DUREE_SOUMISSION,
            DUREE_REVELATION_OFFRES,
            DUREE_ENGAGEMENT_VOTES,
            DUREE_REVELATION_VOTES
          );
        const ao = await tm.getAppelOffre(1n);
        expect(ao.totalMembres).to.equal(BigInt(c.members.length));
        expect(ao.quorumRequis).to.equal(c.expectedQuorum);
        expect(ao.dureeDeuxiemeSession).to.equal(600n); // 10 minutes par défaut

        // Révoquer un juré dans Registry après création ne modifie ni le snapshot ni le quorum du marché #1
        await reg.connect(admin).revokeJuryMember(jury1.address);
        const aoAfter = await tm.getAppelOffre(1n);
        expect(aoAfter.totalMembres).to.equal(BigInt(c.members.length));
        expect(aoAfter.quorumRequis).to.equal(c.expectedQuorum);
        expect(await tm.juryAutorisePourAppel(1n, jury1.address)).to.equal(true);
      }
    });

    it("Scénario 1 : Quorum atteint avant la deadline -> le scrutin reste ouvert jusqu'à la date limite pour les autres jurés puis passe à RevelationVotes", async function () {
      const {
        tenderManager,
        tenderManagerAddress,
        chainId,
        tenderId,
        jury1,
        jury2,
        jury3,
        relayer,
      } = await networkHelpers.loadFixture(setupTenderReadyForVotingFixture);

      // 3 membres -> quorum = 2. On est à t = début de EngagementVotes (10 min restantes)
      const aoStart = await tenderManager.getAppelOffre(tenderId);
      expect(aoStart.etat).to.equal(2n); // EngagementVotes
      expect(aoStart.quorumRequis).to.equal(2n);

      // 1er vote (1/2)
      const s1 = ethers.hexlify(ethers.randomBytes(32));
      await tenderManager
        .connect(jury1)
        .engagerVote(
          tenderId,
          computeVoteCommitment(tenderManagerAddress, chainId, tenderId, jury1.address, 2n, s1)
        );

      // 2e vote (2/2) -> quorum minimal atteint (événement QuorumReached émis)
      const s2 = ethers.hexlify(ethers.randomBytes(32));
      await expect(
        tenderManager
          .connect(jury2)
          .engagerVote(
            tenderId,
            computeVoteCommitment(tenderManagerAddress, chainId, tenderId, jury2.address, 2n, s2)
          )
      )
        .to.emit(tenderManager, "QuorumReached")
        .withArgs(tenderId, 1n, 2n, 2n);

      // Le scrutin NE SE FERME PAS avant la date limite : avancerPhase est refusé tant que le délai n'est pas écoulé
      const [readyBeforeDeadline] = await tenderManager.peutAvancerPhase(tenderId);
      expect(readyBeforeDeadline).to.equal(false);
      await expect(tenderManager.connect(relayer).avancerPhase(tenderId)).to.be.revertedWith(
        "Transition not available"
      );

      // Le 3e juré (jury3) peut donc lui aussi voter avant la date limite (3/2) !
      const s3 = ethers.hexlify(ethers.randomBytes(32));
      await tenderManager
        .connect(jury3)
        .engagerVote(
          tenderId,
          computeVoteCommitment(tenderManagerAddress, chainId, tenderId, jury3.address, 2n, s3)
        );

      // À l'expiration de la date limite : le quorum (3 >= 2) est vérifié et le relayer passe à RevelationVotes
      await networkHelpers.time.increase(Number(DUREE_ENGAGEMENT_VOTES) + 1);
      const [readyAtDeadline, reason] = await tenderManager.peutAvancerPhase(tenderId);
      expect(readyAtDeadline).to.equal(true);
      expect(reason).to.equal("Voting deadline reached with quorum satisfied");

      await expect(tenderManager.connect(relayer).avancerPhase(tenderId))
        .to.emit(tenderManager, "PhaseChangee")
        .withArgs(tenderId, 3n); // RevelationVotes

      const aoReveal = await tenderManager.getAppelOffre(tenderId);
      expect(aoReveal.etat).to.equal(3n);
      expect(aoReveal.nombreVotesEngages).to.equal(3n);
      expect(aoReveal.nombreVotesReveles).to.equal(0n); // Les engagements ne sont pas comptés comme révélés !
    });

    it("Scénario 2 : Quorum non atteint à la deadline -> QuorumNonAtteint -> Programmation Session 2 (quorum = 1, engagements S1 conservés) -> Clôture", async function () {
      const {
        tenderManager,
        tenderManagerAddress,
        chainId,
        tenderId,
        admin,
        jury1,
        jury2,
        relayer,
      } = await networkHelpers.loadFixture(setupTenderReadyForVotingFixture);

      // Seulement jury1 vote en Session 1 (1/2 < quorum 2)
      const saltJ1 = ethers.hexlify(ethers.randomBytes(32));
      const commJ1 = computeVoteCommitment(
        tenderManagerAddress,
        chainId,
        tenderId,
        jury1.address,
        1n,
        saltJ1
      );
      await tenderManager.connect(jury1).engagerVote(tenderId, commJ1);

      // Expiration des 10 minutes de la Session 1
      await networkHelpers.time.increase(Number(DUREE_ENGAGEMENT_VOTES) + 1);

      // Le relayer détecte l'expiration sans quorum -> bascule vers QuorumNonAtteint (Etat = 5)
      await expect(tenderManager.connect(relayer).avancerPhase(tenderId))
        .to.emit(tenderManager, "QuorumNotReached")
        .withArgs(tenderId, 1n, 1n, 2n)
        .and.to.emit(tenderManager, "SecondSessionScheduled")
        .withArgs(tenderId, 600n, 1n)
        .and.to.emit(tenderManager, "PhaseChangee")
        .withArgs(tenderId, 5n);

      const aoWaiting = await tenderManager.getAppelOffre(tenderId);
      expect(aoWaiting.etat).to.equal(5n); // QuorumNonAtteint
      expect(aoWaiting.estCloture).to.equal(false);
      expect(aoWaiting.offreGagnanteId).to.equal(0n);
      expect(aoWaiting.quorumRequis).to.equal(1n);
      expect(aoWaiting.nombreVotesEngages).to.equal(1n); // Engagement S1 conservé !
      expect(aoWaiting.nombreVotesReveles).to.equal(0n);

      // L'administrateur personnalise la durée de la Session 2 à 15 minutes (900s) et démarre la 2e convocation
      const customSession2Duration = 900n;
      await expect(
        tenderManager.connect(admin).programmerDeuxiemeSession(tenderId, customSession2Duration)
      )
        .to.emit(tenderManager, "SecondSessionStarted")
        .and.to.emit(tenderManager, "PhaseChangee")
        .withArgs(tenderId, 2n); // Retour en EngagementVotes (Session 2)

      const aoSession2 = await tenderManager.getAppelOffre(tenderId);
      expect(aoSession2.etat).to.equal(2n);
      expect(aoSession2.numeroSession).to.equal(2n);
      expect(aoSession2.quorumRequis).to.equal(1n);
      expect(aoSession2.dureeDeuxiemeSession).to.equal(customSession2Duration);
      expect(aoSession2.dateFinEngagementVotes).to.equal(
        aoSession2.dateDebutPhase + customSession2Duration
      );

      // La Session 2 ne se ferme PAS immédiatement à t=0 malgré l'engagement S1 de jury1 : les autres jurés peuvent voter !
      const [readyImmediatelyInS2] = await tenderManager.peutAvancerPhase(tenderId);
      expect(readyImmediatelyInS2).to.equal(false);

      // jury1 (ayant déjà voté en S1) ne peut pas voter une 2e fois en S2
      await expect(tenderManager.connect(jury1).engagerVote(tenderId, commJ1)).to.be.revertedWith(
        "Already committed"
      );

      // jury2 vote en Session 2 ; la Session 2 reste ouverte jusqu'à sa date limite
      const saltJ2 = ethers.hexlify(ethers.randomBytes(32));
      const commJ2 = computeVoteCommitment(
        tenderManagerAddress,
        chainId,
        tenderId,
        jury2.address,
        1n,
        saltJ2
      );
      await tenderManager.connect(jury2).engagerVote(tenderId, commJ2);

      // Avant l'expiration des 15 minutes de la Session 2, le scrutin reste ouvert
      await expect(tenderManager.connect(relayer).avancerPhase(tenderId)).to.be.revertedWith(
        "Transition not available"
      );

      // À l'expiration de la date limite de la Session 2 -> passage vers RevelationVotes (2 >= quorum 1)
      await networkHelpers.time.increase(Number(customSession2Duration) + 1);
      await tenderManager.connect(relayer).avancerPhase(tenderId);
      expect((await tenderManager.getAppelOffre(tenderId)).etat).to.equal(3n);

      // Révélation réussie pour jury1 (vote issu de S1 conservé !) ET jury2 (vote issu de S2)
      await tenderManager.connect(jury1).revelerVote(tenderId, 1n, saltJ1);
      await tenderManager.connect(jury2).revelerVote(tenderId, 1n, saltJ2);

      // Clôture à l'échéance de révélation -> Offre #1 désignée gagnante (2/2 voix)
      await networkHelpers.time.increase(Number(DUREE_REVELATION_VOTES) + 1);
      await expect(tenderManager.connect(relayer).avancerPhase(tenderId))
        .to.emit(tenderManager, "TenderClosed")
        .withArgs(tenderId, 1n, 2n);

      const aoClosed = await tenderManager.getAppelOffre(tenderId);
      expect(aoClosed.estCloture).to.equal(true);
      expect(aoClosed.offreGagnanteId).to.equal(1n);
    });

    it("Démarre automatiquement la 2e session sans intervention admin et passe à QuorumNonAtteintFinal si aucun vote n'est engagé", async function () {
      const { tenderManager, tenderId, relayer } =
        await networkHelpers.loadFixture(setupTenderReadyForVotingFixture);

      // 0 vote en Session 1 -> expiration
      await networkHelpers.time.increase(Number(DUREE_ENGAGEMENT_VOTES) + 1);
      await tenderManager.connect(relayer).avancerPhase(tenderId);
      expect((await tenderManager.getAppelOffre(tenderId)).etat).to.equal(5n); // QuorumNonAtteint

      // Aucun admin connecté : après le délai de grâce (2 min), le relayer démarre automatiquement la Session 2 (10 min par défaut)
      const autoStartDelay = await tenderManager.DELAI_AUTO_DEUXIEME_SESSION();
      await networkHelpers.time.increase(Number(autoStartDelay) + 1);
      await expect(tenderManager.connect(relayer).avancerPhase(tenderId))
        .to.emit(tenderManager, "SecondSessionStarted");

      const aoS2 = await tenderManager.getAppelOffre(tenderId);
      expect(aoS2.etat).to.equal(2n);
      expect(aoS2.numeroSession).to.equal(2n);
      expect(aoS2.quorumRequis).to.equal(1n);

      // Toujours 0 vote pendant les 10 minutes de la Session 2 -> QuorumNonAtteintFinal (Etat = 6)
      const defaultS2Duration = await tenderManager.DUREE_DEUXIEME_SESSION_DEFAUT();
      await networkHelpers.time.increase(Number(defaultS2Duration) + 1);

      await expect(tenderManager.connect(relayer).avancerPhase(tenderId))
        .to.emit(tenderManager, "QuorumNotReached")
        .withArgs(tenderId, 2n, 0n, 1n)
        .and.to.emit(tenderManager, "PhaseChangee")
        .withArgs(tenderId, 6n);

      const aoFinal = await tenderManager.getAppelOffre(tenderId);
      expect(aoFinal.etat).to.equal(6n); // QuorumNonAtteintFinal
      expect(aoFinal.estCloture).to.equal(false);
      expect(aoFinal.offreGagnanteId).to.equal(0n);

      // Pas de 3e session automatique !
      const [canAdvanceAfterFinal] = await tenderManager.peutAvancerPhase(tenderId);
      expect(canAdvanceAfterFinal).to.equal(false);
      await expect(tenderManager.connect(relayer).avancerPhase(tenderId)).to.be.revertedWith(
        "Transition not available"
      );
    });

    it("Gère le cas limite où un juré engage son vote mais ne le révèle jamais", async function () {
      const {
        tenderManager,
        tenderManagerAddress,
        chainId,
        tenderId,
        jury1,
        jury2,
        relayer,
      } = await networkHelpers.loadFixture(setupTenderReadyForVotingFixture);

      const s1 = ethers.hexlify(ethers.randomBytes(32));
      const s2 = ethers.hexlify(ethers.randomBytes(32));

      await tenderManager
        .connect(jury1)
        .engagerVote(
          tenderId,
          computeVoteCommitment(tenderManagerAddress, chainId, tenderId, jury1.address, 2n, s1)
        );
      await tenderManager
        .connect(jury2)
        .engagerVote(
          tenderId,
          computeVoteCommitment(tenderManagerAddress, chainId, tenderId, jury2.address, 2n, s2)
        );

      // Passage en RevelationVotes après expiration de la date limite
      await networkHelpers.time.increase(Number(DUREE_ENGAGEMENT_VOTES) + 1);
      await tenderManager.connect(relayer).avancerPhase(tenderId);

      // AUCUN des deux jurés ne révèle son vote avant la deadline !
      await networkHelpers.time.increase(Number(DUREE_REVELATION_VOTES) + 1);
      await tenderManager.connect(relayer).avancerPhase(tenderId);

      const aoClosed = await tenderManager.getAppelOffre(tenderId);
      expect(aoClosed.etat).to.equal(4n); // Cloture
      expect(aoClosed.estCloture).to.equal(true);
      expect(aoClosed.nombreVotesReveles).to.equal(0n);
      expect(aoClosed.offreGagnanteId).to.equal(0n); // Aucun gagnant faute de vote révélé
    });
  });

  // =========================================================================
  // 5. ENTREPRISES & VALIDATION DÉPLOIEMENT
  // =========================================================================
  describe("5. Entreprises & Validation de déploiement", function () {
    it("Empêche double soumission et révélation par une autre entreprise", async function () {
      const { tenderManager, tenderManagerAddress, chainId, admin, company1, company2, relayer } =
        await networkHelpers.loadFixture(deployTenderChainFixture);

      await tenderManager
        .connect(admin)
        .creerAppelOffre(
          CID_SPEC,
          DUREE_SOUMISSION,
          DUREE_REVELATION_OFFRES,
          DUREE_ENGAGEMENT_VOTES,
          DUREE_REVELATION_VOTES
        );

      const montant = ethers.parseEther("10");
      const delai = 20n;
      const salt = ethers.hexlify(ethers.randomBytes(32));
      const comm = computeOfferCommitment(
        tenderManagerAddress,
        chainId,
        1n,
        company1.address,
        montant,
        delai,
        HASH_DOC_1,
        salt
      );

      await tenderManager.connect(company1).soumettreOffre(1n, comm, HASH_DOC_1, CID_DOC_1);
      await expect(
        tenderManager.connect(company1).soumettreOffre(1n, comm, HASH_DOC_1, CID_DOC_1)
      ).to.be.revertedWith("Already submitted");

      await networkHelpers.time.increase(Number(DUREE_SOUMISSION) + 1);
      await tenderManager.connect(relayer).avancerPhase(1n);

      await expect(
        tenderManager.connect(company2).revelerOffre(1n, 1n, montant, delai, salt)
      ).to.be.revertedWith("Not offer owner");
    });

    it("Valide la liste du jury avant déploiement", async function () {
      const [, jury1, jury2] = await ethers.getSigners();
      expect(validateJuryMembers([jury1.address.toLowerCase(), jury2.address])).to.deep.equal([
        jury1.address,
        jury2.address,
      ]);
      expect(() => validateJuryMembers([])).to.throw("au moins une adresse");
      expect(() => validateJuryMembers([ethers.ZeroAddress])).to.throw("adresse nulle");
      expect(() => validateJuryMembers([jury1.address, jury1.address])).to.throw(
        "adresse dupliquée"
      );
    });
  });
});
