// SPDX-License-Identifier: GPL-3.0
pragma solidity >=0.8.2 <0.9.0;

import "@openzeppelin/contracts/access/Ownable.sol";

/*
    Misiones: el juego, hecho contrato

    Este contrato reemplaza al servidor del juego. El administrador lo autoriza en GameItems como
    cuenta de juego (autorizarJuego), y desde entonces es el propio contrato quien:
    - entrega el objeto de cada mision (crearObjeto) con rareza y nivel sorteados,
    - sube el nivel de un objeto (subirNivel),
    - lleva las monedas y las piedras de cada jugador.
    Nadie tiene una clave privada de "cuenta de juego": las reglas las ejecuta el contrato.

    Las misiones se completan en orden y una sola vez por jugador. Cada una tiene un tiempo de espera:
    primero se inicia y, cuando pasa el tiempo, se reclama el premio.

    El azar sale del valor del bloque (prevrandao) mezclado con el jugador y un contador. Sirve para una red
    de pruebas, pero un validador podria influir en el resultado: no usar asi con dinero real.
*/
interface IItemsMisiones {
    function crearObjeto(address _jugador, uint256 _tipoId, uint256 _nivelInicial, uint256 _rareza, string memory _uriIPFS) external;
    function subirNivel(uint256 _tokenId, uint256 _nivelNuevo) external;
    function ownerOf(uint256 tokenId) external view returns (address);
    function obtenerAtributos(uint256 _tokenId) external view returns (uint256 tipoId, string memory nombre, uint256 nivel, uint256 rareza);
    function totalTipos() external view returns (uint256);
    function nivelMaximo() external view returns (uint256);
}

contract Misiones is Ownable {

    struct Mision {
        uint256 tipoId;       // tipo de objeto que entrega; 0 = mision de nivel (sube el nivel de un objeto del jugador)
        uint256 numero;       // nivel base del objeto entregado, o niveles que sube el objeto elegido
        uint256 rarezaMinima; // 0 comun, 1 raro, 2 epico, 3 legendario
        uint256 monedas;      // premio en monedas
        uint256 duracion;     // segundos entre iniciar y reclamar
        uint256 region;       // 0 a 4: define las probabilidades de rareza
    }

    IItemsMisiones public items;
    string public baseURI; // carpeta IPFS con los metadatos, por ejemplo ipfs://<CID>/ (archivos "<tipo>-<rareza>.json")

    uint256 public totalMisiones;
    uint256 public precioPiedra = 50;
    uint256 public nivelesPorPiedra = 5;

    uint256 private _contadorAzar;

    mapping(uint256 => Mision) public misiones;
    mapping(address => uint256) public monedas;
    mapping(address => uint256) public piedras;
    mapping(address => mapping(uint256 => uint256)) public inicio;      // momento en que el jugador inicio la mision (0 = no iniciada)
    mapping(address => mapping(uint256 => bool)) public completada;

    event MisionesCargadas(uint256 cantidad, uint256 total);
    event BaseURIFijada(string nuevaBase);
    event MisionIniciada(address indexed jugador, uint256 indexed misionId, uint256 reclamableDesde);
    event MisionReclamada(address indexed jugador, uint256 indexed misionId, uint256 monedasGanadas, uint256 rareza, uint256 nivel);
    event PiedraComprada(address indexed jugador, uint256 monedasRestantes);
    event PiedraUsada(address indexed jugador, uint256 indexed tokenId, uint256 nivelNuevo);

    // el administrador pasa a ser el owner del contrato
    constructor(address _administrador, address _direccionItems) Ownable(_administrador) {
        require(_direccionItems != address(0), "Direccion invalida");
        items = IItemsMisiones(_direccionItems);
    }

    function fijarBaseURI(string memory _base) public onlyOwner {
        baseURI = _base;

        emit BaseURIFijada(_base);
    }

    // agrega misiones al final del mapa (se pueden cargar por tandas); su orden es el de carga
    function cargarMisiones(
        uint256[] memory _tipos,
        uint256[] memory _numeros,
        uint256[] memory _rarezas,
        uint256[] memory _monedas,
        uint256[] memory _duraciones,
        uint256[] memory _regiones
    ) public onlyOwner {
        uint256 cantidad = _tipos.length;
        require(cantidad > 0, "No hay misiones");
        require(
            _numeros.length == cantidad && _rarezas.length == cantidad && _monedas.length == cantidad &&
            _duraciones.length == cantidad && _regiones.length == cantidad,
            "Las listas deben tener el mismo largo"
        );

        uint256 maximo = items.nivelMaximo();
        uint256 tipos = items.totalTipos();

        for (uint256 i = 0; i < cantidad; i++) {
            require(_tipos[i] <= tipos, "El tipo de objeto no existe");
            require(_numeros[i] >= 1 && _numeros[i] <= maximo, "Nivel fuera de rango");
            require(_rarezas[i] <= 3, "Rareza no valida");
            require(_regiones[i] <= 4, "Region no valida");

            totalMisiones++;
            misiones[totalMisiones] = Mision(_tipos[i], _numeros[i], _rarezas[i], _monedas[i], _duraciones[i], _regiones[i]);
        }

        emit MisionesCargadas(cantidad, totalMisiones);
    }

    // paso 1: el jugador inicia la mision (la anterior debe estar completada)
    function iniciarMision(uint256 _id) public {
        require(_id >= 1 && _id <= totalMisiones, "La mision no existe");
        require(!completada[msg.sender][_id], "Ya completaste esta mision");
        require(inicio[msg.sender][_id] == 0, "La mision ya esta en curso");
        require(_id == 1 || completada[msg.sender][_id - 1], "Primero completa la mision anterior");

        inicio[msg.sender][_id] = block.timestamp;

        emit MisionIniciada(msg.sender, _id, block.timestamp + misiones[_id].duracion);
    }

    // paso 2: cuando pasa el tiempo, reclama el premio. _tokenId solo se usa en misiones de nivel (el objeto que sube).
    function reclamarMision(uint256 _id, uint256 _tokenId) public {
        require(_id >= 1 && _id <= totalMisiones, "La mision no existe");
        require(!completada[msg.sender][_id], "Ya completaste esta mision");
        require(inicio[msg.sender][_id] != 0, "Primero inicia la mision");

        Mision memory m = misiones[_id];
        require(block.timestamp >= inicio[msg.sender][_id] + m.duracion, "La mision aun no termina");

        // se anota todo antes de llamar a GameItems
        completada[msg.sender][_id] = true;
        monedas[msg.sender] += m.monedas;

        uint256 rareza = 0;
        uint256 nivel = 0;

        if (m.tipoId == 0) {
            nivel = _subirNivelDe(msg.sender, _tokenId, m.numero);
        } else {
            (rareza, nivel) = _sortear(m.region, m.rarezaMinima, m.numero);
            items.crearObjeto(msg.sender, m.tipoId, nivel, rareza, _uri(m.tipoId, rareza));
        }

        emit MisionReclamada(msg.sender, _id, m.monedas, rareza, nivel);
    }

    function comprarPiedra() public {
        require(monedas[msg.sender] >= precioPiedra, "No tienes monedas suficientes");

        monedas[msg.sender] -= precioPiedra;
        piedras[msg.sender]++;

        emit PiedraComprada(msg.sender, monedas[msg.sender]);
    }

    function usarPiedra(uint256 _tokenId) public {
        require(piedras[msg.sender] > 0, "No tienes piedras");

        piedras[msg.sender]--;
        uint256 nivelNuevo = _subirNivelDe(msg.sender, _tokenId, nivelesPorPiedra);

        emit PiedraUsada(msg.sender, _tokenId, nivelNuevo);
    }

    // probabilidades (en %) de [comun, raro, epico, legendario] segun la region del mapa
    function probabilidades(uint256 _region) public pure returns (uint256 comun, uint256 raro, uint256 epico, uint256 legendario) {
        if (_region == 0) {
            return (70, 25, 5, 0);
        }
        if (_region == 1) {
            return (45, 35, 17, 3);
        }
        if (_region == 2) {
            return (25, 40, 27, 8);
        }
        if (_region == 3) {
            return (0, 45, 40, 15);
        }
        return (0, 20, 50, 30);
    }

    // sube el nivel de un objeto del jugador, sin pasar del maximo
    function _subirNivelDe(address _jugador, uint256 _tokenId, uint256 _niveles) internal returns (uint256) {
        require(items.ownerOf(_tokenId) == _jugador, "No eres el propietario de ese objeto");

        (, , uint256 nivelActual, ) = items.obtenerAtributos(_tokenId);
        uint256 maximo = items.nivelMaximo();
        require(nivelActual < maximo, "El objeto ya esta al nivel maximo");

        uint256 nivelNuevo = nivelActual + _niveles;
        if (nivelNuevo > maximo) {
            nivelNuevo = maximo;
        }

        items.subirNivel(_tokenId, nivelNuevo);

        return nivelNuevo;
    }

    // tira la rareza segun la region; la rareza de la mision es un minimo. Cuanto mas rara, mas nivel (+2 por escalon).
    function _sortear(uint256 _region, uint256 _minima, uint256 _base) internal returns (uint256 rareza, uint256 nivel) {
        _contadorAzar++;
        uint256 hash = uint256(keccak256(abi.encodePacked(block.prevrandao, msg.sender, _contadorAzar, block.timestamp)));
        uint256 tirada = hash % 100;

        (uint256 comun, uint256 raro, uint256 epico, ) = probabilidades(_region);

        if (tirada < comun) {
            rareza = 0;
        } else if (tirada < comun + raro) {
            rareza = 1;
        } else if (tirada < comun + raro + epico) {
            rareza = 2;
        } else {
            rareza = 3;
        }

        if (rareza < _minima) {
            rareza = _minima;
        }

        nivel = _base + ((hash / 100) % 3) + 2 * (rareza - _minima);

        uint256 maximo = items.nivelMaximo();
        if (nivel > maximo) {
            nivel = maximo;
        }
    }

    // direccion IPFS de los metadatos: <baseURI><tipo>-<rareza>.json (vacia si el administrador aun no fijo la base)
    function _uri(uint256 _tipoId, uint256 _rareza) internal view returns (string memory) {
        if (bytes(baseURI).length == 0) {
            return "";
        }
        return string(abi.encodePacked(baseURI, _aTexto(_tipoId), "-", _aTexto(_rareza), ".json"));
    }

    function _aTexto(uint256 _numero) internal pure returns (string memory) {
        if (_numero == 0) {
            return "0";
        }

        uint256 temporal = _numero;
        uint256 digitos = 0;
        while (temporal != 0) {
            digitos++;
            temporal /= 10;
        }

        bytes memory texto = new bytes(digitos);
        while (_numero != 0) {
            digitos--;
            texto[digitos] = bytes1(uint8(48 + (_numero % 10)));
            _numero /= 10;
        }

        return string(texto);
    }
}
