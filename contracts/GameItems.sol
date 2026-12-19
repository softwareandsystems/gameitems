// SPDX-License-Identifier: GPL-3.0
pragma solidity >=0.8.2 <0.9.0;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/*
    GameItems: objetos de videojuego como NFT (ERC-721)

    Cuentas con permisos (se indican al desplegar):
    - Administrador (owner): crea tipos y objetos, hasta el tope de cada tipo.
    - Cuentas de juego (una por cada juego o servidor): solo pueden SUBIR el nivel de un objeto,
      hasta nivelMaximo. El administrador las autoriza y las puede retirar.
    - Jugador: dueño de sus objetos, los transfiere con transferFrom / safeTransferFrom.
    - Cualquiera: puede consultar propietario y atributos (sin gas).
*/
contract GameItems is ERC721, Ownable {

    uint256 public nivelMaximo = 50;

    uint256 private _nextTokenId;
    uint256 public totalTipos;

    struct TipoObjeto {
        string nombre;
        uint256 tope;
        uint256 creados;
    }

    struct Objeto {
        uint256 id;
        uint256 tipoId;
        uint256 nivel;
        uint256 rareza; //0 comun, 1 raro, 2 epico, 3 legendario
        string uriIPFS;
    }

    mapping(address => bool) public cuentasJuego;
    mapping(uint256 => TipoObjeto) private tipos;
    mapping(uint256 => Objeto) private objetos;

    event TipoCreado(uint256 indexed tipoId, string nombre, uint256 tope);
    event ObjetoCreado(uint256 indexed tokenId, address indexed propietario, uint256 indexed tipoId, uint256 nivel, uint256 rareza);
    event NivelActualizado(uint256 indexed tokenId, uint256 nivelAnterior, uint256 nivelNuevo);
    event URIAsignada(uint256 indexed tokenId, string uriIPFS);
    event JuegoAutorizado(address indexed cuenta);
    event JuegoRetirado(address indexed cuenta);

    modifier esCuentaJuego() {
        require(cuentasJuego[msg.sender], "Solo una cuenta de juego puede subir el nivel");
        _;
    }

    // crean objetos el administrador (a mano) y las cuentas de juego autorizadas (recompensas de misiones)
    modifier puedeCrear() {
        require(msg.sender == owner() || cuentasJuego[msg.sender], "Solo el administrador o una cuenta de juego puede crear objetos");
        _;
    }

    // el administrador pasa a ser el owner del contrato (no tiene que ser quien despliega)
    constructor(address _administrador, address _cuentaJuego) ERC721("GameItems", "GITM") Ownable(_administrador) {
        require(_cuentaJuego != address(0), "Direccion invalida");
        require(_administrador != _cuentaJuego, "Las cuentas deben ser distintas");
        cuentasJuego[_cuentaJuego] = true;
        emit JuegoAutorizado(_cuentaJuego);
    }

    function autorizarJuego(address _cuenta) public onlyOwner {
        require(_cuenta != address(0), "Direccion invalida");
        require(_cuenta != owner(), "El administrador no puede ser cuenta de juego");
        require(!cuentasJuego[_cuenta], "Ya esta autorizada");

        cuentasJuego[_cuenta] = true;

        emit JuegoAutorizado(_cuenta);
    }

    function retirarJuego(address _cuenta) public onlyOwner {
        require(cuentasJuego[_cuenta], "No es una cuenta de juego");

        cuentasJuego[_cuenta] = false;

        emit JuegoRetirado(_cuenta);
    }

    function crearTipo(string memory _nombre, uint256 _tope) public onlyOwner {
        require(bytes(_nombre).length > 0, "Nombre vacio");
        require(_tope > 0, "El tope debe ser mayor a cero");

        uint256 tipoId = ++totalTipos;
        tipos[tipoId] = TipoObjeto(_nombre, _tope, 0);

        emit TipoCreado(tipoId, _nombre, _tope);
    }

    function crearObjeto(address _jugador, uint256 _tipoId, uint256 _nivelInicial, uint256 _rareza, string memory _uriIPFS) public puedeCrear {
        require(_tipoId >= 1 && _tipoId <= totalTipos, "El tipo no existe");
        require(tipos[_tipoId].creados < tipos[_tipoId].tope, "Se alcanzo el tope de unidades");
        require(_nivelInicial >= 1 && _nivelInicial <= nivelMaximo, "Nivel inicial fuera de rango");
        require(_rareza <= 3, "Rareza no valida");

        tipos[_tipoId].creados++;
        uint256 tokenId = ++_nextTokenId;

        objetos[tokenId] = Objeto(tokenId, _tipoId, _nivelInicial, _rareza, _uriIPFS);

        _safeMint(_jugador, tokenId);

        emit ObjetoCreado(tokenId, _jugador, _tipoId, _nivelInicial, _rareza);
    }

    function subirNivel(uint256 _tokenId, uint256 _nivelNuevo) public esCuentaJuego {
        require(_ownerOf(_tokenId) != address(0), "El NFT no existe");
        require(_nivelNuevo > objetos[_tokenId].nivel, "El nivel nuevo debe ser mayor al actual");
        require(_nivelNuevo <= nivelMaximo, "Supera el nivel maximo");

        uint256 nivelAnterior = objetos[_tokenId].nivel;
        objetos[_tokenId].nivel = _nivelNuevo;

        emit NivelActualizado(_tokenId, nivelAnterior, _nivelNuevo);
    }

    // Solo rellena un objeto que quedo sin IPFS; si ya tiene direccion, no se puede cambiar.
    function asignarURI(uint256 _tokenId, string memory _uriIPFS) public onlyOwner {
        require(_ownerOf(_tokenId) != address(0), "El NFT no existe");
        require(bytes(objetos[_tokenId].uriIPFS).length == 0, "El objeto ya tiene IPFS");
        require(bytes(_uriIPFS).length > 0, "La direccion IPFS esta vacia");

        objetos[_tokenId].uriIPFS = _uriIPFS;

        emit URIAsignada(_tokenId, _uriIPFS);
    }

    function existe(uint256 _tokenId) public view returns (bool) {
        return _ownerOf(_tokenId) != address(0);
    }

    function obtenerAtributos(uint256 _tokenId) public view returns (uint256 tipoId, string memory nombre, uint256 nivel, uint256 rareza) {
        require(_ownerOf(_tokenId) != address(0), "El NFT no existe");

        Objeto memory objeto = objetos[_tokenId];

        return (objeto.tipoId, tipos[objeto.tipoId].nombre, objeto.nivel, objeto.rareza);
    }

    function tipo(uint256 _tipoId) public view returns (string memory nombre, uint256 tope, uint256 creados) {
        require(_tipoId >= 1 && _tipoId <= totalTipos, "El tipo no existe");

        TipoObjeto memory t = tipos[_tipoId];

        return (t.nombre, t.tope, t.creados);
    }

    // identificadores de todos los objetos de un jugador (para armar su inventario)
    function tokensDe(address _propietario) public view returns (uint256[] memory) {
        uint256[] memory resultado = new uint256[](balanceOf(_propietario));

        uint256 contador = 0;

        for(uint256 i = 1; i <= _nextTokenId; i++) {
            if(_ownerOf(i) == _propietario) {
                resultado[contador] = i;
                contador++;
            }
        }

        return resultado;
    }

    function tokenURI(uint256 _tokenId) public view override returns (string memory) {
        require(_ownerOf(_tokenId) != address(0), "El NFT no existe");
        return objetos[_tokenId].uriIPFS;
    }
}
