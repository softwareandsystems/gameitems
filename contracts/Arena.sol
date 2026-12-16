// SPDX-License-Identifier: GPL-3.0
pragma solidity >=0.8.2 <0.9.0;

/*
    Arena: aplicacion externa de ejemplo

    Solo deja entrar a quien posea un objeto de cierto tipo con un nivel minimo
    (ejemplo del informe: Espada del Dragon de nivel 12 o mas).
    Solo consulta a GameItems, nunca lo modifica.
*/
interface IItemsArena {
    function existe(uint256 _tokenId) external view returns (bool);
    function ownerOf(uint256 tokenId) external view returns (address);
    function obtenerAtributos(uint256 _tokenId) external view returns (uint256 tipoId, string memory nombre, uint256 nivel, uint256 rareza);
}

contract Arena {

    IItemsArena public items;
    uint256 public tipoRequerido;
    uint256 public nivelMinimo;

    mapping(address => bool) public haIngresado;

    event IngresoArena(address indexed jugador, uint256 indexed tokenId, uint256 nivel);

    constructor(address _direccionItems, uint256 _tipoRequerido, uint256 _nivelMinimo) {
        require(_direccionItems != address(0), "Direccion invalida");
        items = IItemsArena(_direccionItems);
        tipoRequerido = _tipoRequerido;
        nivelMinimo = _nivelMinimo;
    }

    // solo lectura: dice si el jugador podria entrar con ese objeto y, si no, por que
    function verificar(address _jugador, uint256 _tokenId) public view returns (bool ok, string memory motivo) {
        if (!items.existe(_tokenId)) {
            return (false, "El objeto no existe");
        }
        if (items.ownerOf(_tokenId) != _jugador) {
            return (false, "No eres el propietario de ese objeto");
        }

        (uint256 tipoId, , uint256 nivel, ) = items.obtenerAtributos(_tokenId);

        if (tipoId != tipoRequerido) {
            return (false, "El objeto no es del tipo requerido");
        }
        if (nivel < nivelMinimo) {
            return (false, "El nivel del objeto es insuficiente");
        }
        return (true, "");
    }

    // el jugador firma la transaccion: asi Arena sabe que quien se presenta es el dueño
    function entrar(uint256 _tokenId) public {
        (bool ok, string memory motivo) = verificar(msg.sender, _tokenId);
        require(ok, motivo);

        (, , uint256 nivel, ) = items.obtenerAtributos(_tokenId);

        haIngresado[msg.sender] = true;

        emit IngresoArena(msg.sender, _tokenId, nivel);
    }
}
