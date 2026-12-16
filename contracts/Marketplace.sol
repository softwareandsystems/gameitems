// SPDX-License-Identifier: GPL-3.0
pragma solidity >=0.8.2 <0.9.0;

/*
    Marketplace: intercambios y ventas directas de objetos de GameItems

    Antes de ofrecer un intercambio o publicar una venta, el dueño debe autorizar
    este contrato sobre ese objeto (approve). Al ejecutar, el contrato vuelve a
    verificar propiedad y autorizacion; si algo no coincide, revierte y no se mueve nada.
    No hay catalogo: la venta es directa, una por objeto.
*/
interface IItemsMarket {
    function ownerOf(uint256 tokenId) external view returns (address);
    function getApproved(uint256 tokenId) external view returns (address);
    function isApprovedForAll(address owner, address operator) external view returns (bool);
    function transferFrom(address from, address to, uint256 tokenId) external;
}

contract Marketplace {

    IItemsMarket public items;

    struct Intercambio {
        address oferente;
        uint256 tokenOfrecido;
        uint256 tokenDeseado;
        bool activo;
    }

    struct Venta {
        address vendedor;
        uint256 precio; //en wei
    }

    uint256 public totalIntercambios;
    mapping(uint256 => Intercambio) public intercambios;
    mapping(uint256 => Venta) public ventas; //tokenId => venta

    event IntercambioOfrecido(uint256 indexed ofertaId, address indexed oferente, uint256 tokenOfrecido, uint256 indexed tokenDeseado);
    event IntercambioRealizado(uint256 indexed ofertaId, address indexed oferente, address indexed aceptante, uint256 tokenOfrecido, uint256 tokenDeseado);
    event IntercambioCancelado(uint256 indexed ofertaId);

    event VentaPublicada(uint256 indexed tokenId, address indexed vendedor, uint256 precio);
    event VentaRealizada(uint256 indexed tokenId, address indexed vendedor, address indexed comprador, uint256 precio);
    event VentaCancelada(uint256 indexed tokenId, address indexed vendedor);

    constructor(address _direccionItems) {
        require(_direccionItems != address(0), "Direccion invalida");
        items = IItemsMarket(_direccionItems);
    }

    // ---------- intercambios ----------

    function ofrecerIntercambio(uint256 _tokenOfrecido, uint256 _tokenDeseado) public {
        require(items.ownerOf(_tokenOfrecido) == msg.sender, "No eres propietario del objeto ofrecido");
        require(items.ownerOf(_tokenDeseado) != msg.sender, "Ya posees el objeto deseado");
        require(estaAutorizado(msg.sender, _tokenOfrecido), "Primero autoriza el objeto al contrato");

        uint256 ofertaId = ++totalIntercambios;
        intercambios[ofertaId] = Intercambio(msg.sender, _tokenOfrecido, _tokenDeseado, true);

        emit IntercambioOfrecido(ofertaId, msg.sender, _tokenOfrecido, _tokenDeseado);
    }

    function aceptarIntercambio(uint256 _ofertaId) public {
        Intercambio memory o = intercambios[_ofertaId];

        require(o.activo, "La oferta no esta activa");
        require(items.ownerOf(o.tokenDeseado) == msg.sender, "No eres propietario del objeto deseado");
        require(items.ownerOf(o.tokenOfrecido) == o.oferente, "El oferente ya no posee su objeto");
        require(estaAutorizado(o.oferente, o.tokenOfrecido), "El oferente retiro la autorizacion");
        require(estaAutorizado(msg.sender, o.tokenDeseado), "Primero autoriza tu objeto al contrato");

        // primero se cierra la oferta y despues se mueven los objetos
        intercambios[_ofertaId].activo = false;

        items.transferFrom(o.oferente, msg.sender, o.tokenOfrecido);
        items.transferFrom(msg.sender, o.oferente, o.tokenDeseado);

        emit IntercambioRealizado(_ofertaId, o.oferente, msg.sender, o.tokenOfrecido, o.tokenDeseado);
    }

    function cancelarIntercambio(uint256 _ofertaId) public {
        require(intercambios[_ofertaId].activo, "La oferta no esta activa");
        require(intercambios[_ofertaId].oferente == msg.sender, "Solo el oferente puede cancelar");

        intercambios[_ofertaId].activo = false;

        emit IntercambioCancelado(_ofertaId);
    }

    // ---------- ventas directas ----------

    function publicarVenta(uint256 _tokenId, uint256 _precio) public {
        require(_precio > 0, "El precio debe ser mayor a cero");
        require(items.ownerOf(_tokenId) == msg.sender, "No eres propietario del objeto");
        require(estaAutorizado(msg.sender, _tokenId), "Primero autoriza el objeto al contrato");

        ventas[_tokenId] = Venta(msg.sender, _precio);

        emit VentaPublicada(_tokenId, msg.sender, _precio);
    }

    function comprar(uint256 _tokenId) public payable {
        Venta memory v = ventas[_tokenId];

        require(v.vendedor != address(0), "El objeto no esta en venta");
        require(msg.sender != v.vendedor, "No puedes comprar tu propio objeto");
        require(msg.value == v.precio, "Debes enviar el monto exacto");
        require(items.ownerOf(_tokenId) == v.vendedor, "El vendedor ya no posee el objeto");
        require(estaAutorizado(v.vendedor, _tokenId), "El vendedor retiro la autorizacion");

        // primero se cierra la venta y despues se mueve el objeto y el dinero
        delete ventas[_tokenId];

        items.transferFrom(v.vendedor, msg.sender, _tokenId);
        payable(v.vendedor).transfer(v.precio);

        emit VentaRealizada(_tokenId, v.vendedor, msg.sender, v.precio);
    }

    function cancelarVenta(uint256 _tokenId) public {
        require(ventas[_tokenId].vendedor != address(0), "El objeto no esta en venta");
        require(ventas[_tokenId].vendedor == msg.sender, "Solo el vendedor puede cancelar");

        delete ventas[_tokenId];

        emit VentaCancelada(_tokenId, msg.sender);
    }

    // ---------- apoyo ----------

    function estaAutorizado(address _propietario, uint256 _tokenId) public view returns (bool) {
        return items.getApproved(_tokenId) == address(this) || items.isApprovedForAll(_propietario, address(this));
    }
}
