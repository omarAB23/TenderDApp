// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";

interface IRegistry {
    function isJuryMember(address member) external view returns (bool);

    function getJuryMembers() external view returns (address[] memory);

    function getJuryMemberCount() external view returns (uint256);
}

/**
 * @title Registry
 * @notice Source unique de vérité pour la gestion des membres du jury de TenderChain.
 * @dev Les entreprises ne sont pas enregistrées ici : toute adresse valide qui n'est
 *      ni l'administrateur (owner) ni un membre actif du jury agit comme entreprise.
 */
contract Registry is Ownable, IRegistry {
    // Indique si une adresse est actuellement membre actif du jury
    mapping(address => bool) public isJuryMember;

    // Liste dynamique des membres actifs du jury (sans doublon ni adresse révoquée)
    address[] private juryMembers;

    // Index + 1 de chaque membre actif dans `juryMembers` (permet une suppression en O(1))
    mapping(address => uint256) private juryMemberIndexPlusOne;

    event JuryMemberRegistered(address indexed member);
    event JuryMemberRevoked(address indexed member);

    constructor(
        address initialOwner,
        address[] memory initialJuryMembers
    ) Ownable(initialOwner) {
        for (uint256 i = 0; i < initialJuryMembers.length; i++) {
            _addJuryMember(initialJuryMembers[i]);
        }
    }

    /**
     * @notice Ajoute un nouveau membre actif au jury (ou réinscrit un ancien membre révoqué).
     * @param member Adresse Ethereum du membre à habiliter.
     */
    function registerJuryMember(address member) external onlyOwner {
        _addJuryMember(member);
    }

    /**
     * @notice Révoque un membre actif du jury et le retire de la liste active.
     * @param member Adresse Ethereum du membre à révoquer.
     */
    function revokeJuryMember(address member) external onlyOwner {
        require(isJuryMember[member], "Not registered");

        isJuryMember[member] = false;

        // Retrait en O(1) par échange avec le dernier élément (swap-and-pop)
        uint256 indexToRemove = juryMemberIndexPlusOne[member] - 1;
        uint256 lastIndex = juryMembers.length - 1;

        if (indexToRemove != lastIndex) {
            address lastMember = juryMembers[lastIndex];
            juryMembers[indexToRemove] = lastMember;
            juryMemberIndexPlusOne[lastMember] = indexToRemove + 1;
        }

        juryMembers.pop();
        delete juryMemberIndexPlusOne[member];

        emit JuryMemberRevoked(member);
    }

    /**
     * @notice Retourne la liste complète des membres actifs du jury.
     */
    function getJuryMembers() external view returns (address[] memory) {
        return juryMembers;
    }

    /**
     * @notice Retourne le nombre actuel de membres actifs du jury.
     */
    function getJuryMemberCount() external view returns (uint256) {
        return juryMembers.length;
    }

    function _addJuryMember(address member) internal {
        require(member != address(0), "Invalid address");
        require(!isJuryMember[member], "Already registered");

        isJuryMember[member] = true;
        juryMembers.push(member);
        juryMemberIndexPlusOne[member] = juryMembers.length;

        emit JuryMemberRegistered(member);
    }
}
